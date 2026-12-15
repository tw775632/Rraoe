//2.8 版本检测：读根目录 version.json，数字被改过就在顶部提示刷新（绝不自动刷）
//启动那次只记基线、不提示；之后切回前台再读到不同的值才亮横幅
const VERSION_FILE = "./version.json";
let versionBaseline = "";//基线：启动时读到的版本；空表示还没读到过（离线 / 404）

//带时间戳 + no-store：绕过浏览器和 iOS PWA 的缓存；任何失败都当没读到，静默返回空串
async function fetchRemoteVersion(){
    try{
        const response = await fetch(VERSION_FILE + "?t=" + Date.now(), { cache: "no-store" });
        if(!response.ok){
            return "";
        }
        const data = await response.json();
        const value = data && data.version;
        return typeof value === "string" ? value.trim() : "";
    }catch(error){
        return "";
    }
}

function showVersionBanner(){
    const banner = document.getElementById("versionBanner");
    if(!banner){
        return;
    }
    banner.classList.add("show");
}

//isFirst=true 只记基线不提示；基线为空时同样只记录，避免第一次就误报
async function checkVersion(isFirst){
    const remote = await fetchRemoteVersion();
    if(remote === ""){
        return;
    }
    if(isFirst || versionBaseline === ""){
        versionBaseline = remote;
        return;
    }
    if(remote !== versionBaseline){
        showVersionBanner();
    }
}

//启动检查：页面加载完成后读一次，只做基线（load 已经过了就直接跑）
function initVersionCheck(){
    if(document.readyState === "complete"){
        checkVersion(true);
        return;
    }
    window.addEventListener("load", function(){
        checkVersion(true);
    });
}

//切回前台再查一次：iOS 主屏应用从后台回来时触发；横幅不主动关，下次变了还会再亮
document.addEventListener("visibilitychange", function(){
    if(document.visibilityState === "visible"){
        checkVersion(false);
    }
});

//点横幅：用带时间戳的地址重载，确保真的去服务器拿新页面，不命中旧缓存
document.getElementById("versionBanner").addEventListener("click", function(){
    location.replace(location.pathname + "?v=" + Date.now());
});
