async function saveNewFragment(fragmentext,fragmenttag){
    const newFragment = {
        who:"user",
        type:"fragment",
        text:fragmentext,
        tag:fragmenttag,
        time:new Date().toLocaleString()
    };
    //放进聊天记录
    messagesData.push(newFragment);
    await saveData("messages","messagesData",messagesData);
    //2.放进碎片库里
    let oldFragments = await loadData("fragments","fragmentsData")||[];
    oldFragments.push(newFragment);
    await saveData("fragments","fragmentsData",oldFragments);
    //3.刷新页面
    renderMessages();
    }

