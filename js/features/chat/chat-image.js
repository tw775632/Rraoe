//2.581 聊天图片：压缩参数集中在这里
const CHAT_IMAGE_MAX_EDGE = 1600;//长边上限
const CHAT_IMAGE_QUALITY = 0.82;//重画成 JPEG 的质量
const CHAT_IMAGE_KEEP_BYTES = 200 * 1024;//原文件本来就小于 200KB 的不压缩，直接用原图

//把图片文件读成 dataURL
function readImageFileAsDataUrl(file){
    return new Promise(function(resolve,reject){
        const reader = new FileReader();
        reader.onload = function(){ resolve(String(reader.result || "")); };
        reader.onerror = function(){ reject(new Error("read failed")); };
        reader.readAsDataURL(file);
    });
}

//解码 dataURL，拿原始宽高；解不出来算失败
function decodeImageDataUrl(dataUrl){
    return new Promise(function(resolve,reject){
        const image = new Image();
        image.onload = function(){ resolve(image); };
        image.onerror = function(){ reject(new Error("decode failed")); };
        image.src = dataUrl;
    });
}

//2.581 发图前的压缩：小图原样用；大图 canvas 重画，长边 ≤1600、JPEG 0.82、保持原比例
//返回 { dataUrl, width, height }，宽高是最终尺寸，之后存进消息里
async function prepareChatImage(file){
    const original = await readImageFileAsDataUrl(file);
    const image = await decodeImageDataUrl(original);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if(!width || !height){
        throw new Error("size unknown");//尺寸都拿不到就当读图失败
    }
    if(file.size < CHAT_IMAGE_KEEP_BYTES){
        return { dataUrl:original, width:width, height:height };//小图不压缩，原图直接用
    }
    const scale = Math.min(1, CHAT_IMAGE_MAX_EDGE / Math.max(width, height));//只缩不放
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";//透明图转 JPEG 时垫白底
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(image, 0, 0, targetWidth, targetHeight);//按目标尺寸重画，比例不变
    return { dataUrl:canvas.toDataURL("image/jpeg", CHAT_IMAGE_QUALITY), width:targetWidth, height:targetHeight };
}

//2.64 聊天图片仓库：images 里一条一个键，键 = 图片 id（img_ 开头），值 = dataURL 字符串
//和早期的 avatar_user / avatar_peer 老头像数据放在同一个仓库，只是键前缀不同，结构完全兼容
//启动时把整仓读进 chatImageMap，渲染时同步取，不用每条消息都等异步
async function loadChatImages(){
    chatImageMap = await loadAllRecords("images");
    return chatImageMap;
}

//写一张聊天图片：id 用「时间戳 + 随机」保证唯一，写库成功后同步进内存缓存
async function addChatImage(dataUrl){
    const id = CHAT_IMAGE_KEY_PREFIX + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2,8);
    await saveData("images", id, dataUrl);//值是 dataURL 本身，和老头像数据同一种存法
    chatImageMap[id] = dataUrl;
    return id;
}

//2.68 删掉一张聊天图片：先从库里删，再从内存缓存删；供「改图 / 删碎片」清理旧图
async function removeChatImage(imageId){
    if(!imageId){
        return;
    }
    await deleteData("images", imageId);
    delete chatImageMap[imageId];
}

//渲染用：只认消息上的 imageId；取不到返回空串，由调用方显示「不在本机」占位
function chatImageSrcOf(msg){
    if(!msg || !msg.imageId){
        return "";
    }
    return chatImageMap[msg.imageId] || "";
}

//2.64 备份用：只导出聊天图片（img_ 前缀），images 里剩下的老头像不重复带
function chatImageBackupMap(){
    const result = {};
    Object.keys(chatImageMap).forEach(function(id){
        if(id.indexOf(CHAT_IMAGE_KEY_PREFIX) === 0){
            result[id] = chatImageMap[id];
        }
    });
    return result;
}

//2.581 选完图：非图片直接忽略；读图/压缩失败只提示一句，不发坏消息
async function handleChatImageFile(file){
    if(!file || !/^image\//.test(file.type)){
        return;//不是图片就当没选
    }
    let prepared;
    try{
        prepared = await prepareChatImage(file);
    }catch(error){
        alert("图片读取失败，换一张试试");
        return;
    }
    const imageId = await addChatImage(prepared.dataUrl);//2.64 图片进 images 仓库
    const newMsg = {
        who:"user",
        type:"image",//和塔罗一样走「非文字消息」的同一套渲染分支
        imageId:imageId,//2.64 消息里只记图片 id，不写 dataURL
        width:prepared.width,
        height:prepared.height,
        time:new Date().toLocaleString()//有 time 才进时间戳、日期分隔与日历定位
    };
    messagesData.push(newMsg);
    await saveData("messages","all",messagesData);
    appendMessage(newMsg);//2.9 只追加这一条，渲染完统一贴底
    beginUserReplyWindow();//这是一条正常消息：peer 照现有节奏回复
}

//2.582 图片大图预览：独立覆盖层，点图片或点空白都关，桌面端 Esc 也关
let imageViewerOpen = false;
let imageViewerScrollTop = 0;//打开前的聊天滚动位置，关闭后原样还原
let imageViewerOpenedAt = 0;//刚打开的这一下不算「点空白关闭」，避免开了又被同一次点击关掉

//背景不许滚：预览层里没有要滚的内容，拦掉就不会带动聊天区
function blockImageViewerScroll(event){
    event.preventDefault();
}

//打开：没有图不开；正在选中态（长按菜单开着）时先退出选中，不叠预览
function openChatImagePreview(src){
    if(!src){
        return;
    }
    if(selectedNoteMsg){
        exitNoteSelection();
        return;
    }
    const viewer = document.getElementById("imageViewer");
    const img = document.getElementById("imageViewerImg");
    imageViewerScrollTop = chatArea.scrollTop;//先记住位置
    img.src = src;
    viewer.classList.remove("failed");//换图时清掉上一次的失败态
    viewer.classList.add("show");
    viewer.setAttribute("aria-hidden","false");
    imageViewerOpen = true;
    imageViewerOpenedAt = Date.now();
    document.addEventListener("touchmove", blockImageViewerScroll, { passive:false });//禁掉滚动穿透
    document.addEventListener("wheel", blockImageViewerScroll, { passive:false });
}

function closeImageViewer(){
    if(!imageViewerOpen){
        return;
    }
    const viewer = document.getElementById("imageViewer");
    const img = document.getElementById("imageViewerImg");
    imageViewerOpen = false;
    viewer.classList.remove("show");
    viewer.classList.remove("failed");
    viewer.setAttribute("aria-hidden","true");
    img.removeAttribute("src");//断开加载，下次换图重新走一遍
    document.removeEventListener("touchmove", blockImageViewerScroll);
    document.removeEventListener("wheel", blockImageViewerScroll);
    chatArea.scrollTop = imageViewerScrollTop;//关闭后滚动位置保持不变
}

//点图片本身与点空白都是同一次 click：一起关掉
document.getElementById("imageViewer").addEventListener("click", function(){
    if(Date.now() - imageViewerOpenedAt < 300){
        return;//刚打开的那次点击不算，防止开完立刻被自己关掉
    }
    closeImageViewer();
});
//加载失败：只留一句提示，不留黑屏卡住，点一下照样能关
document.getElementById("imageViewerImg").addEventListener("error", function(){
    if(!imageViewerOpen){
        return;
    }
    document.getElementById("imageViewer").classList.add("failed");
});
//桌面端 Esc
document.addEventListener("keydown", function(event){
    if(imageViewerOpen && event.key === "Escape"){
        closeImageViewer();
    }
});
