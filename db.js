// ===== IndexedDB =====
let dbInstance = null;

//open the database
function openDB() {
    return new Promise(function(resolve,reject){
        const request = indexedDB.open("chatAppDB",5);

        request.onupgradeneeded = function(event){
            const db = event.target.result;
            //create the object store,add a new type,plus version number+1
            if(!db.objectStoreNames.contains("messages")){
                db.createObjectStore("messages");//object store:messages
            }
            if(!db.objectStoreNames.contains("collections")){
                db.createObjectStore("collections");//object store:collections
            }
            if(!db.objectStoreNames.contains("diaries")){
                db.createObjectStore("diaries");//object store:diaries
            }
            if(!db.objectStoreNames.contains("images")){
                db.createObjectStore("images");//object store:images
            }
            if(!db.objectStoreNames.contains("settings")){
                db.createObjectStore("settings");//object store:settings
            }
            //2.57.1 信箱：只补建缺失的仓库，老库升级不动原有数据
            if(!db.objectStoreNames.contains("letters")){
                db.createObjectStore("letters");//object store:letters
            }
            //2.58 媒体仓库：图片/表情包单独存，消息里只留 mediaId
            if(!db.objectStoreNames.contains("media")){
                db.createObjectStore("media");//object store:media
            }
        };
        request.onsuccess = function(event){
            dbInstance = event.target.result;//get the database object,save all the object store
            resolve(dbInstance);//tell the promise that the database is opened
        };
        request.onerror = function(event){
            reject(event.target.error);//tell the promise that the database open failed
        };
        request.onblocked = function(){
            alert("请关闭其他标签页后刷新本页面");//tell the promise that the database open failed
        };
    });
}
//save :object store\key\value
function saveData(storeName,key,value){
    return new Promise(function(resolve,reject){
        if(!dbInstance || !dbInstance.objectStoreNames.contains(storeName)){
            resolve();
            return;
        }
        try{
            const tx = dbInstance.transaction(storeName,"readwrite");//start a transaction,readwrite mode
            const store = tx.objectStore(storeName);//get the object store
            const req = store.put(value,key);
            req.onsuccess = function(){resolve();};
            req.onerror = function(){reject(req.error);};
        }catch(error){
            resolve();
        }   
    });
}
//read :object store\key\return Promise
function loadData(storeName,key){
    return new Promise(function(resolve,reject){
        if(!dbInstance || !dbInstance.objectStoreNames.contains(storeName)){
            resolve(null);
            return;
        }
        try{
        const tx = dbInstance.transaction(storeName,"readonly");//start a transaction,readonly mode
        const store = tx.objectStore(storeName);//get the object store
        const req = store.get(key);//read
        req.onsuccess = function(){resolve(req.result);};
        req.onerror = function(){reject(req.error);};
    }catch(error){
            resolve(null);
        }
    });
}
