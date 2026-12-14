const HOME_APPS = [//2.53-A 主页面：手机桌面式排布
//软件表：按添加顺序排列；位置固定，不做拖拽排序
    {name:"聊天", page:"chatPage", icon:"message-circle-more"},
    {name:"信箱", page:"mailboxPage", icon:"mail"},//2.57.1 信箱入口
    {name:"时光碎片", page:"fragmentsPage", icon:"gift"},//时光碎片入口
];
let homePageIndex = 0;//当前桌面页

function goHomePage(index){
    const pages = document.querySelectorAll(".homeAppPage");
    if(pages.length === 0) return;
    homePageIndex = Math.max(0, Math.min(index, pages.length - 1));
    document.getElementById("homePages").style.transform = "translateX(" + (-homePageIndex * 100) + "%)";
    document.querySelectorAll(".homeDot").forEach(function(dot, i){
        dot.classList.toggle("active", i === homePageIndex);
    });
}

//按可用高度算每页行数（每行 4 个），再按软件数量分页
function renderHome(){
    const pager = document.getElementById("homePager");
    const pagesBox = document.getElementById("homePages");
    const dotsBox = document.getElementById("homeDots");
    if(!pager || pager.clientHeight === 0) return;//不在主页面时不重算
    const rootStyle = getComputedStyle(document.documentElement);
    const iconSize = parseFloat(rootStyle.getPropertyValue("--home-icon-size")) || 56;
    const labelHeight = parseFloat(rootStyle.getPropertyValue("--home-label-height")) || 14;
    const rowGap = parseFloat(rootStyle.getPropertyValue("--home-row-gap")) || 14;
    const cellHeight = iconSize + 4 + labelHeight;
    const rows = Math.max(1, Math.floor((pager.clientHeight + rowGap) / (cellHeight + rowGap)));
    const perPage = rows * 4;
    const pageCount = Math.max(1, Math.ceil(HOME_APPS.length / perPage));
    if(homePageIndex >= pageCount) homePageIndex = pageCount - 1;

    pagesBox.innerHTML = "";
    dotsBox.innerHTML = "";
    for(let p = 0; p < pageCount; p++){
        const pageEl = document.createElement("div");
        pageEl.className = "homeAppPage";
        HOME_APPS.slice(p * perPage, (p + 1) * perPage).forEach(function(app){
            const btn = document.createElement("button");
            btn.className = "homeApp";
            btn.type = "button";
            const icon = document.createElement("span");
            icon.className = "homeAppIcon";
            icon.dataset.icon = app.icon;//统一由 icons.js 填充
            const name = document.createElement("span");
            name.className = "homeAppName";
            name.textContent = app.name;
            btn.appendChild(icon);
            btn.appendChild(name);
            btn.addEventListener("click", function(){
                showPage(app.page);
            });
            pageEl.appendChild(btn);
        });
        pagesBox.appendChild(pageEl);

        const dot = document.createElement("button");
        dot.className = "homeDot" + (p === homePageIndex ? " active" : "");
        dot.type = "button";
        dot.setAttribute("aria-label", "第" + (p + 1) + "页");
        dot.addEventListener("click", function(){ goHomePage(p); });
        dotsBox.appendChild(dot);
    }
    goHomePage(homePageIndex);
    hydrateIcons(pagesBox);//主页面重绘后补填软件图标
    checkIcons();//主页面重绘后自检一次
}

//左右滑动翻页：水平位移超过 40px 才翻页，避免误触
(function(){
    const pager = document.getElementById("homePager");
    let startX = null;
    pager.addEventListener("pointerdown", function(event){ startX = event.clientX; });
    pager.addEventListener("pointerup", function(event){
        if(startX === null) return;
        const dx = event.clientX - startX;
        startX = null;
        if(Math.abs(dx) > 40) goHomePage(homePageIndex + (dx < 0 ? 1 : -1));
    });
    pager.addEventListener("pointercancel", function(){ startX = null; });
})();

