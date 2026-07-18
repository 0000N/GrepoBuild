// ==UserScript==
// @name         GrepoBuild
// @version      1.0.0
// @match        http://*.grepolis.com/game/*
// @match        https://*.grepolis.com/game/*
// @grant        none
// ==/UserScript==

(function() {
    var uw = typeof unsafeWindow != 'undefined' ? unsafeWindow : window;
    var wait = setInterval(function() {
        if (!uw.$ || !uw.gpAjax || !uw.ITowns) return;
        if (document.getElementById('loader')) return;
        clearInterval(wait); init();
    }, 500);

    function init() {
        var $ = uw.$;
        $('<style>').text(
            '#build_panel{position:fixed;top:60px;right:10px;width:280px;background:#12121a;'+
            'border:1px solid #333;border-radius:5px;z-index:2147483647;color:#ddd;'+
            'pointer-events:auto;font:13px Arial;box-shadow:0 0 15px rgba(0,0,0,.7)}'+
            '#build_panel *{pointer-events:auto}'+
            '#build_header{background:#1a1a2e;padding:8px 10px;border-radius:5px 5px 0 0;'+
            'display:flex;justify-content:space-between;align-items:center;cursor:pointer;user-select:none}'+
            '#build_header.on{background:#2a2a10}'+
            '#build_body{padding:8px}'+
            '#build_timer{padding:6px 0;font-size:13px;text-align:center;user-select:none}'+
            '#build_toggle{width:14px;height:14px;border-radius:50%;background:#555}'+
            '#build_toggle.on{background:#4caf50;box-shadow:0 0 6px #4caf50}'+
            '#build_list{font-size:11px;color:#aaa;margin-top:4px}'+
            '#build_list div{padding:2px 4px}'+
            '#build_list .done{color:#4caf50}'+
            '#build_list .ready{color:#ffcc00}'+
            '#build_list .blocked{color:#666}'+
            '#build_info{font-size:10px;color:#888;padding:2px 0;text-align:center}'
        ).appendTo('head');

        var active = false, running = false;
        var intv = null;

        function sleep(ms) { return new Promise(function(r) { setTimeout(r, ms); }); }
        function ajaxPost(c,a,d) { return new Promise(function(r) { uw.gpAjax.ajaxPost(c,a,d,false,function(){r();}); }); }

        function getBuildings(townId) {
            var c = uw.MM.getOnlyCollectionByName('Building');
            return c && c.models ? c.models : [];
        }

        function getQueue() {
            var c = uw.MM.getOnlyCollectionByName('BuildingQueue');
            return c && c.models ? c.models : [];
        }

        function getResources(townId) {
            try {
                var t = uw.ITowns.getTown(townId);
                return t.resources();
            } catch(e){} return null;
        }

        var PRIORITY = ['farm','lumber','stonemason','ironer','warehouse','docks','barracks','academy','temple','theater','thermal_baths','library','senate','museum','oracle','wall','tower','hideout','market','workshop'];

        function getNextBuild(townId) {
            var blds = getBuildings(townId);
            var res = getResources(townId);
            if (!res) return null;

            for (var p = 0; p < PRIORITY.length; p++) {
                for (var i = 0; i < blds.length; i++) {
                    var a = blds[i].attributes;
                    if (a.type !== PRIORITY[p]) continue;
                    if (a.is_max_level) continue;
                    if (res.wood < a.upgrade_cost.wood || res.stone < a.upgrade_cost.stone || res.iron < a.upgrade_cost.iron) continue;
                    return blds[i];
                }
            }
            return null;
        }

        async function doBuild() {
            var towns = uw.MM.getOnlyCollectionByName('Town').models;
            for (var ti = 0; ti < towns.length; ti++) {
                var t = towns[ti].attributes;
                if (t.on_small_island) continue;
                var q = getQueue();
                if (q.length) break;

                var bld = getNextBuild(t.id);
                if (!bld) continue;

                await ajaxPost('frontend_bridge','execute',{
                    model_url:'Building/'+bld.id,
                    action_name:'upgrade',
                    arguments:{},
                    town_id:t.id
                });
                await sleep(2000);
            }
        }

        function refresh() {
            $('#build_toggle').toggleClass('on', active);
            $('#build_header').toggleClass('on', active);
            var q = getQueue();
            var ti = $('#build_timer');
            if (!active) ti.text('Arrete').css('color','#888');
            else if (running) ti.text('Construction...').css('color','#4fc3f7');
            else if (q.length) ti.text('En attente...').css('color','#ffcc00');
            else { var bld = getNextBuild(uw.ITowns.getCurrentTown().id); ti.text(bld?'Prete':'Tout max').css('color',bld?'#4caf50':'#888'); }

            var html = '';
            var blds = getBuildings(uw.ITowns.getCurrentTown().id);
            for (var i = 0; i < blds.length; i++) {
                var a = blds[i].attributes;
                var cls = a.is_max_level ? 'done' : (a.level === 0 ? 'blocked' : 'ready');
                html += '<div class="'+cls+'">'+a.type+' lv'+a.level+(a.is_max_level?' MAX':'')+'</div>';
            }
            $('#build_list').html(html);
            $('#build_info').text('Villes: '+uw.ITowns.towns.length+' | File: '+q.length);
        }

        function stop() { active=false; clearInterval(intv); intv=null; refresh(); }
        function start() { active=true; intv=setInterval(tick,3000); tick(); }

        async function tick() {
            if (!active||running) return;
            var q = getQueue();
            if (q.length) { refresh(); return; }
            running = true; refresh();
            await doBuild();
            running = false; refresh();
        }

        var p = $('<div id="build_panel"><div id="build_header"><b style="color:#ffcc00">GrepoBuild</b><span style="font-size:11px;color:#888">v1.0.0</span><div id="build_toggle"></div></div><div id="build_body"><div id="build_timer">Arrete</div><div id="build_list"></div><div id="build_info"></div></div></div>');
        $('body').append(p);
        $('#build_header').click(function(){ active?stop():start(); });
        refresh();
    }
})();
