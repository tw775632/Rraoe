// 雷诺曼牌库（36 张）

const lenormandNames = [
    "骑士", "四叶草", "船", "房子", "树", "云",
    "蛇", "棺材", "花束", "镰刀", "鞭子", "鸟",
    "孩子", "狐狸", "熊", "星星", "鹳", "狗",
    "高塔", "花园", "山", "十字路口", "老鼠", "心",
    "戒指", "书", "信", "男人", "女人", "百合",
    "太阳", "月亮", "钥匙", "鱼", "锚", "十字架"
];

const lenormandDeck = lenormandNames.map(function(name, index) {
    return { number: index + 1, name: name };   // 序号从 1 开始，自动生成
});