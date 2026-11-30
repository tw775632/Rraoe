// ===== IndexedDB =====
let dbInstance = null;

//open the database
function openDB() {
    return new Promise(function(resolve,reject){
        const request = indexedDB.open("charAppDB",1);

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
        };
        request.onsuccess = function(event){
            dbInstance = event.target.result;//get the database object,save all the object store
            resolve(dbInstance);//tell the promise that the database is opened
        };
        request.onerror = function(event){
            reject(event.target.error);//tell the promise that the database open failed
        };
    });
}
//save :object store\key\value
function saveData(storeName,key,value){
    return new Promise(function(resolve,reject){
    const tx = dbInstance.transaction(storeName,"readwrite");//start a transaction,readwrite mode
    const store = tx.objectStore(storeName);//get the object store
    const req = store.put(value,key);
    req.onsuccess = function(){resolve();};
    req.onerror = function(){reject(req.error);};
    });
}
//read :object store\key\return Promise
function loadData(storeName,key){
    return new Promise(function(resolve,reject){
        const tx = dbInstance.transaction(storeName,"readonly");//start a transaction,readonly mode
        const store = tx.objectStore(storeName);//get the object store
        const req = store.get(key);//read
        req.onsuccess = function(){resolve(req.result);};
        req.onerror = function(){reject(req.error);};
        });
    }
