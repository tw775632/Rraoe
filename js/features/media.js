function rebuildMediaMap(){
        mediaMap = {};
        mediaData.forEach(function(item){
            if(item && item.id){
                mediaMap[item.id] = item;
            }
        });
    }

    //从 dataURL 里抠 MIME：data:image/png;base64,... → image/png
    function mediaMimeOf(dataUrl){
        const match = /^data:([^;,]+)/.exec(String(dataUrl || ""));
        return match ? match[1] : "";
    }

    //是否是内嵌 dataURL（老数据里的图片/表情包都是这个形态）
    function isEmbeddedDataUrl(value){
        return typeof value === "string" && /^data:[^,]+,/.test(value);
    }

    //2.58 新发图片/表情包：写进媒体仓库并返回 id，消息里只留这个 id
    async function addMedia(dataUrl,kind){
        const id = "m_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2,8);
        mediaData.push({
            id: id,
            kind: kind === MEDIA_KIND_STICKER ? MEDIA_KIND_STICKER : MEDIA_KIND_IMAGE,
            mime: mediaMimeOf(dataUrl),
            data: dataUrl,
            createdAt: Date.now(),
        });
        rebuildMediaMap();
        await saveData("media","all",mediaData);
        return id;
    }

    //渲染用：优先按 mediaId 取；取不到再退回老的内嵌字段；都没有返回空串
    //2.64 起 media 里 kind:"image" 的旧聊天图片记录不再读取（聊天图片已改存 images 仓库），这条函数现在只服务表情包
    function mediaSrcOf(msg){
        if(!msg){
            return "";
        }
        if(msg.mediaId && mediaMap[msg.mediaId] && mediaMap[msg.mediaId].kind !== MEDIA_KIND_IMAGE){
            return mediaMap[msg.mediaId].data || "";
        }
        const legacy = msg.image || msg.imageData || msg.sticker || msg.stickerData;
        return isEmbeddedDataUrl(legacy) ? legacy : "";
    }

    //老字段名 → 媒体类型；迁移时按顺序取第一个存在的
    const LEGACY_MEDIA_FIELDS = [
        {field:"image", kind:MEDIA_KIND_IMAGE},
        {field:"imageData", kind:MEDIA_KIND_IMAGE},
        {field:"sticker", kind:MEDIA_KIND_STICKER},
        {field:"stickerData", kind:MEDIA_KIND_STICKER},
    ];

    //2.58 一次性迁移：把老消息里的内嵌 dataURL 抽到媒体仓库，消息原位换成 mediaId
    //幂等：迁移完老字段已删除，再跑一次找不到 legacy 会直接返回 false
    //2.64 已停用（boot.js 不再调用）：聊天图片改存 images 仓库后，这条迁移抽出来的 mediaId 已经没人解析，
    //再跑只会往 media 里堆一批读不到的 kind:"image" 记录。老数据抛弃是明确的取舍，media 里的老记录也不删。
    async function migrateEmbeddedMedia(){
        if(!hasStore("media")){
            return false;//media 仓库不可用：不导备份、不删内嵌数据，等仓库补建后再迁
        }
        const legacyIndexes = [];
        messagesData.forEach(function(msg,index){
            if(!msg || msg.mediaId){
                return;
            }
            const hit = LEGACY_MEDIA_FIELDS.some(function(item){
                return isEmbeddedDataUrl(msg[item.field]);
            });
            if(hit){
                legacyIndexes.push(index);
            }
        });
        if(legacyIndexes.length === 0){
            return false;
        }
        downloadMigrationBackup();//迁移前先导一份完整备份；只下载，不记「今天已备份」
        //先在副本上全部算好，再一次写入：中途失败不会留下半截消息
        const mediaCopy = mediaData.slice();
        const messagesCopy = messagesData.map(function(msg){ return Object.assign({}, msg); });
        legacyIndexes.forEach(function(index){
            const msg = messagesCopy[index];
            const hit = LEGACY_MEDIA_FIELDS.find(function(item){ return isEmbeddedDataUrl(msg[item.field]); });
            if(!hit){
                return;
            }
            const dataUrl = msg[hit.field];
            const id = "m_legacy_" + index + "_" + String(msg.time || "").replace(/[^0-9]/g,"");
            if(!mediaCopy.some(function(item){ return item.id === id; })){
                mediaCopy.push({
                    id: id,
                    kind: hit.kind,
                    mime: mediaMimeOf(dataUrl),
                    data: dataUrl,
                    createdAt: Number(new Date(msg.time || Date.now())) || Date.now(),
                });
            }
            msg.mediaId = id;
            LEGACY_MEDIA_FIELDS.forEach(function(item){ delete msg[item.field]; });//只留引用键
            if(!msg.type){
                msg.type = hit.kind;
            }
        });
        await saveData("media","all",mediaCopy);
        await saveData("messages","all",messagesCopy);
        mediaData = mediaCopy;
        messagesData = messagesCopy;
        rebuildMediaMap();
        return true;
    }
        //2.574 头像迁移：把 images 仓库里的 avatar_user / avatar_peer 复制进 media 仓库（kind = "avatar"）
    //幂等：media 里已经有同 id 的头像就跳过，根本不进写库分支；images 里的老数据原地保留、不删不改
    //这里不导备份、也不写任何「已备份」状态：只是复制一份，原数据不动，没有丢失风险
    async function migrateAvatars(){
        if(!hasStore("media")){
            return false;//media 仓库不可用：先不搬，头像仍从 images 读，等仓库补建后再迁
        }
        const whoList = ["user","peer"];
        const pending = [];
        for(let i = 0; i < whoList.length; i++){
            const id = AVATAR_KEYS[whoList[i]];
            if(mediaData.some(function(item){ return item && item.id === id; })){
                continue;//这个位置已经搬过了
            }
            const legacy = await loadData("images", id);
            if(isEmbeddedDataUrl(legacy)){
                pending.push({id:id, dataUrl:legacy});
            }
        }
        if(pending.length === 0){
            return false;
        }
        //先在副本上拼好、再一次写入：中途失败不会留下半截数据
        const mediaCopy = mediaData.slice();
        pending.forEach(function(item){
            if(mediaCopy.some(function(exist){ return exist && exist.id === item.id; })){
                return;//理论上不会走到，稳妥起见再挡一次
            }
            mediaCopy.push({
                id: item.id,
                kind: MEDIA_KIND_AVATAR,
                mime: mediaMimeOf(item.dataUrl),
                data: item.dataUrl,
                createdAt: Date.now(),
            });
        });
        await saveData("media","all",mediaCopy);
        mediaData = mediaCopy;
        rebuildMediaMap();
        return true;
    }
    //2.574 读取头像：统一按 media id 取（mediaMap[avatar_user / avatar_peer]）
//media 里还没有时才退回 images 老键，保证未迁移 / 刚导入旧数据时头像照样能显示
async function loadAvatarUrls(){
    const whoList = ["user","peer"];
    for(let i = 0; i < whoList.length; i++){
        const who = whoList[i];
        const mediaItem = mediaMap[AVATAR_KEYS[who]];
        if(mediaItem && isEmbeddedDataUrl(mediaItem.data)){
            avatarUrls[who] = mediaItem.data;
            continue;
        }
        const legacy = await loadData("images", AVATAR_KEYS[who]);
        avatarUrls[who] = isEmbeddedDataUrl(legacy) ? legacy : "";//都没有就留空，走灰底占位
    }
}
//居中裁成正方形并压到 256×256 JPEG；返回 dataURL
function cropAvatarToDataURL(file){
    return new Promise(function(resolve,reject){
        const objectUrl = URL.createObjectURL(file);
        const image = new Image();
        image.onload = function(){
            try{
                const side = Math.min(image.naturalWidth, image.naturalHeight);
                const sx = (image.naturalWidth - side) / 2;
                const sy = (image.naturalHeight - side) / 2;
                const size = 256;//统一 256×256
                const canvas = document.createElement("canvas");
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext("2d");
                ctx.fillStyle = "#fff";//透明图片转 JPEG 时垫白底
                ctx.fillRect(0, 0, size, size);
                ctx.drawImage(image, sx, sy, side, side, 0, 0, size, size);
                resolve(canvas.toDataURL("image/jpeg", 0.82));//质量适中
            }catch(error){
                reject(error);
            }finally{
                URL.revokeObjectURL(objectUrl);
            }
        };
        image.onerror = function(){
            URL.revokeObjectURL(objectUrl);
            reject(new Error("decode failed"));
        };
        image.src = objectUrl;
    });
}

//选图后的兜底：非图片、过大、读取失败都提示，并保留原头像
async function handleAvatarFile(file){
    const who = avatarPickWho;
    avatarPickWho = null;
    if(!who || !file) return;
    if(!/^image\//.test(file.type)){
        alert("请选择图片文件");
        return;
    }
    if(file.size > 20 * 1024 * 1024){
        alert("图片太大，请选择 20MB 以内的图片");
        return;
    }
    try{
        const dataUrl = await cropAvatarToDataURL(file);//选图、裁剪、压缩流程不变
        const mediaId = AVATAR_KEYS[who];//固定 id：同一个位置只留一条头像，重复设置就是覆盖
        const nextMedia = mediaData.filter(function(item){ return !item || item.id !== mediaId; });
        nextMedia.push({
            id: mediaId,
            kind: MEDIA_KIND_AVATAR,
            mime: mediaMimeOf(dataUrl),
            data: dataUrl,
            createdAt: Date.now(),
        });
        mediaData = nextMedia;
        rebuildMediaMap();
        await saveData("media","all",mediaData);//2.574 存进 media 仓库，不再写 images
        avatarUrls[who] = dataUrl;
        renderChatDetailForm();
        renderMessages();//历史消息里的头像一起刷新
    }catch(error){
        alert("图片读取失败，请换一张试试");
    }
}

//把头像铺到元素上；没有头像时清掉图片，露出原来的灰底占位
function applyAvatarImage(el, who){
    el.style.backgroundImage = avatarUrls[who] ? 'url("' + avatarUrls[who] + '")' : "";
    if(el.classList.contains("msgAvatar")){
        el.classList.toggle("msgAvatarPhoto", !!avatarUrls[who]);
    }
}
