/* ===== 2.59 后台静音保活 =====
   目的：页面退到后台时别被系统过早挂起。
   做法：循环播放一段听不见的静音音频（全零电平），系统就把页面当成「正在放音频」。
   音频生成一次存 audios 仓库，之后每次启动直接取，存在即跳过，不重复生成。 */
const KEEP_ALIVE_STORE = "audios";         //仓库名（db.js 升到 v7 时补建）
const KEEP_ALIVE_KEY = "silent-keepalive"; //固定 id：幂等，已存在就不再生成
const KEEP_ALIVE_SECONDS = 300;            //5 分钟，循环播放
const KEEP_ALIVE_RATE = 8000;              //采样率 8000Hz：够保活，体积也小（约 4.8MB）
const KEEP_ALIVE_PENDING_TIMEOUT_MS = 3000;//2.9 play() 3 秒不落地就复位：iOS 在后台可能让它永不 resolve
let keepAliveBlob = null;        //内存里的静音音频：关掉再开不必重新读库
let keepAliveUrl = "";           //当前 objectURL：关闭时必须 revoke，别泄漏
let keepAlivePending = false;    //正在取数据 / 正在 play，避免并发重入
let keepAlivePendingTimer = null;//看住 keepAlivePending 的兜底定时器
let keepAlivePrepareTask = null; //正在准备 objectURL 的 Promise：并发调用共用一份
let keepAliveWatchdogBound = false;//pause / ended 看门狗只绑一次
let keepAliveGestureHandler = null;//等用户手势重播的一次性监听

//往字节里写 ASCII：WAV 头的 RIFF / WAVE / fmt / data 都是这四个字符
function writeAsciiBytes(bytes, offset, text){
    for(let i = 0; i < text.length; i++){
        bytes[offset + i] = text.charCodeAt(i);
    }
}

//现场拼一段 8-bit 单声道 PCM 静音 WAV（ArrayBuffer，不转 base64）
//8-bit PCM 的静音值是 0x80（128），不是 0：填 0 会变成满幅负电平的直流
function buildSilentWav(seconds, rate){
    const dataLength = rate * seconds;//每秒 rate 个采样、每个采样 1 字节
    const buffer = new ArrayBuffer(44 + dataLength);
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    writeAsciiBytes(bytes, 0, "RIFF");       //容器标识
    view.setUint32(4, 36 + dataLength, true);//后续长度 = 头剩余 36 + 数据长度
    writeAsciiBytes(bytes, 8, "WAVE");       //格式类型
    writeAsciiBytes(bytes, 12, "fmt ");      //fmt 子块
    view.setUint32(16, 16, true);            //子块长度，PCM 固定 16
    view.setUint16(20, 1, true);             //编码方式 1 = PCM
    view.setUint16(22, 1, true);             //声道数 1 = 单声道
    view.setUint32(24, rate, true);          //采样率
    view.setUint32(28, rate, true);          //每秒字节数 = 采样率 × 1 声道 × 1 字节
    view.setUint16(32, 1, true);             //块对齐 = 1 字节
    view.setUint16(34, 8, true);             //位深 8
    writeAsciiBytes(bytes, 36, "data");      //数据块标识
    view.setUint32(40, dataLength, true);    //数据长度
    bytes.fill(0x80, 44);//采样区全部写 0x80：听不到任何声音
    return buffer;
}

//取静音音频：库里有就直接用（幂等），没有才生成一次并落库
async function ensureKeepAliveSilence(){
    if(keepAliveBlob){
        return keepAliveBlob;
    }
    const saved = await loadData(KEEP_ALIVE_STORE, KEEP_ALIVE_KEY);
    if(saved instanceof Blob && saved.size > 0){
        keepAliveBlob = saved;//已有数据原样用，不再生成
        return keepAliveBlob;
    }
    const wavBuffer = buildSilentWav(KEEP_ALIVE_SECONDS, KEEP_ALIVE_RATE);
    keepAliveBlob = new Blob([wavBuffer], { type:"audio/wav" });//Blob 直接进库，省掉 base64 的 1/3 膨胀
    await saveData(KEEP_ALIVE_STORE, KEEP_ALIVE_KEY, keepAliveBlob);
    return keepAliveBlob;
}

//2.9 先把静音数据备成 objectURL：手势到来时才能同步 play()，await 之后手势上下文就丢了
//并发调用共用同一个 Promise，避免同时拼两遍 WAV
function prepareKeepAliveSource(){
    if(keepAliveUrl){
        return Promise.resolve(keepAliveUrl);
    }
    if(!keepAlivePrepareTask){
        keepAlivePrepareTask = (async function(){
            try{
                const blob = await ensureKeepAliveSilence();
                if(blob && !keepAliveUrl){
                    keepAliveUrl = URL.createObjectURL(blob);//整个开关期间复用同一个 URL
                }
            }catch(error){
                console.info("[保活] 静音音频准备失败：", error);
            }finally{
                keepAlivePrepareTask = null;
            }
            return keepAliveUrl;
        })();
    }
    return keepAlivePrepareTask;
}

//2.9 play() 的 Promise 在后台可能既不 resolve 也不 reject：不兜底会永久锁死后续重播
function resetKeepAlivePending(){
    keepAlivePendingTimer = null;
    if(!keepAlivePending){
        return;
    }
    keepAlivePending = false;
    console.info("[保活] play() 3 秒仍未落地，已复位标记，允许下一次重播");
}

//播放：src 提前备好，play() 前面不留 await（否则用户手势已经作废）
//浏览器要求先有用户手势，被拒时挂一次性监听，用户一碰屏幕就重播
async function playKeepAlive(){
    if(!appSettings.keepAliveEnabled || keepAlivePending){
        return;
    }
    const audio = document.getElementById("keepAliveAudio");
    if(!audio){
        return;
    }
    if(!keepAliveUrl){
        await prepareKeepAliveSource();//首次还没有数据：这一轮多半播不起来，靠下一轮手势同步播
    }
    if(!appSettings.keepAliveEnabled || !keepAliveUrl){
        bindKeepAliveGesture();
        return;//取数据期间用户又关掉了：别再播
    }
    if(!audio.src){
        audio.src = keepAliveUrl;
    }
    keepAlivePending = true;
    keepAlivePendingTimer = setTimeout(resetKeepAlivePending, KEEP_ALIVE_PENDING_TIMEOUT_MS);
    try{
        await audio.play();
        unbindKeepAliveGesture();//播起来了，就不必再等手势
        console.info("[保活] 静音音频已开始播放");
    }catch(error){
        //NotAllowedError（还没有用户手势）与其它失败都走同一条路：等一次手势再试，不弹窗打扰
        console.info("[保活] 静音播放失败（" + ((error && error.name) || "unknown") + "），等下一次用户手势重试");
        bindKeepAliveGesture();
    }finally{
        keepAlivePending = false;
        if(keepAlivePendingTimer){
            clearTimeout(keepAlivePendingTimer);
            keepAlivePendingTimer = null;
        }
    }
}

//2.9 掉播看门狗：锁屏 / 循环结束 / 被系统暂停都要能在后台自愈
//原来只有「回到前台」才检查，后台掉播就整段时间没有声音，页面随即被系统冻结
function handleKeepAliveStopped(){
    if(!appSettings.keepAliveEnabled || document.visibilityState === "visible"){
        return;//前台交给开关与手势那套；关开关时 stopKeepAlive 也会触发 pause，这里不接
    }
    setTimeout(function(){
        const audio = document.getElementById("keepAliveAudio");
        if(appSettings.keepAliveEnabled && audio && audio.paused && document.visibilityState !== "visible"){
            playKeepAlive();
        }
    }, 500);
}

//监听只绑一次：<audio> 是 index.html 里的固定节点，不会重建
function bindKeepAliveWatchdog(){
    if(keepAliveWatchdogBound){
        return;
    }
    const audio = document.getElementById("keepAliveAudio");
    if(!audio){
        return;
    }
    keepAliveWatchdogBound = true;
    audio.addEventListener("pause", handleKeepAliveStopped);
    audio.addEventListener("ended", handleKeepAliveStopped);
}

//停止：pause + 清 src + revokeObjectURL，不留下泄漏的 URL 与解码数据
function stopKeepAlive(){
    const audio = document.getElementById("keepAliveAudio");
    if(audio){
        audio.pause();
        audio.removeAttribute("src");
        audio.load();//丢掉已解码的数据，暂停后不占内存
    }
    if(keepAliveUrl){
        URL.revokeObjectURL(keepAliveUrl);
        keepAliveUrl = "";
    }
}

//一次性手势监听：pointerdown / keydown 触发后自己摘掉，不常驻
function bindKeepAliveGesture(){
    if(keepAliveGestureHandler){
        return;
    }
    keepAliveGestureHandler = function(){
        unbindKeepAliveGesture();
        if(appSettings.keepAliveEnabled){
            playKeepAlive();
        }
    };
    document.addEventListener("pointerdown", keepAliveGestureHandler, true);
    document.addEventListener("keydown", keepAliveGestureHandler, true);
}
function unbindKeepAliveGesture(){
    if(!keepAliveGestureHandler){
        return;
    }
    document.removeEventListener("pointerdown", keepAliveGestureHandler, true);
    document.removeEventListener("keydown", keepAliveGestureHandler, true);
    keepAliveGestureHandler = null;
}

//开关外观：aria-checked 同时驱动滑槽颜色与滑块位置，右侧状态文字跟着变
function renderKeepAliveSwitch(){
    const toggle = document.getElementById("keepAliveSwitch");
    if(!toggle){
        return;
    }
    const on = appSettings.keepAliveEnabled === true;
    toggle.setAttribute("aria-checked", on ? "true" : "false");
    const label = document.getElementById("keepAliveState");
    if(label){
        label.textContent = on ? "开启" : "关闭";
    }
}

//按当前设置让音频跟上：开就播、关就停（启动、点开关、导入备份后都走这里）
function applyKeepAliveState(){
    renderKeepAliveSwitch();
    bindKeepAliveWatchdog();
    if(appSettings.keepAliveEnabled){
        prepareKeepAliveSource();//2.9 先把数据备好：手势到来时 play() 才能同步发出
        playKeepAlive();
    }else{
        stopKeepAlive();
    }
}

//点滑槽开关：先存进 settings，再让音频跟上；刷新后由启动流程按设置恢复
document.getElementById("keepAliveSwitch").addEventListener("click", async function(){
    appSettings = normalizeSettings(Object.assign({},appSettings,{
        keepAliveEnabled: appSettings.keepAliveEnabled !== true,
    }));
    renderKeepAliveSwitch();
    await saveSettings();
    if(appSettings.keepAliveEnabled){
        await playKeepAlive();
    }else{
        stopKeepAlive();
    }
});

//回到前台：iOS 常在切后台时把音频挂起，这里检查一下，被暂停了就自动重播
document.addEventListener("visibilitychange", function(){
    if(document.visibilityState !== "visible" || !appSettings.keepAliveEnabled){
        return;
    }
    const audio = document.getElementById("keepAliveAudio");
    if(!audio || audio.paused){
        playKeepAlive();
    }
});

//2.9 掉播看门狗在模块加载时就绑上：后台暂停不会等我们有机会再 bind
bindKeepAliveWatchdog();