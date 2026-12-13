const asset = filename => new URL('./assets/' + filename, import.meta.url).href;
const artwork = id => ({
  card:asset(id+'-card.webp'), avatar:asset(id+'-avatar.webp'),
  sprite:asset(id+'-actions.webp'), heroArt:asset(id+'-hero.webp')
});

export const FIGHTERS = {
  naruto: {
    id:'naruto', name:'漩涡鸣人', shortName:'鸣人', skill:'螺旋丸', ultimate:'大玉螺旋丸',
    gearName:'查克拉护腕', style:'远程爆发', mode:'九尾查克拉', title:['九尾','觉醒！'],
    description:'披上金色查克拉外衣，释放你的大玉螺旋丸。',
    color:'#ffbd63', ink:'#a25c21', card:asset('naruto-card.webp'), avatar:asset('avatar-v2.webp'),
    sprite:asset('naruto-actions.webp'), heroArt:asset('hero-v2.webp')
  },
  kakashi: {
    id:'kakashi', name:'旗木卡卡西', shortName:'卡卡西', skill:'雷切', ultimate:'雷遁·双雷震',
    gearName:'雷纹手套', style:'雷遁突袭', mode:'雷遁查克拉', title:['雷光','疾驰！'],
    description:'将雷光聚在掌心，抓住破绽施展雷切。',
    color:'#89e4ff', ink:'#196780', card:asset('kakashi-card.webp'), avatar:asset('kakashi-avatar.webp'),
    sprite:asset('kakashi-actions.webp'), heroArt:asset('kakashi-hero.webp')
  },
  guy: {
    id:'guy', name:'迈特·凯', shortName:'凯', skill:'木叶旋风', ultimate:'木叶刚力旋风',
    gearName:'疾风护腿', style:'近身体术', mode:'青春体术', title:['木叶','旋风！'],
    description:'用青春的力量跃向空中，踢出翠绿色的旋风。',
    color:'#a5e986', ink:'#437332', card:asset('guy-card.webp'), avatar:asset('guy-avatar.webp'),
    sprite:asset('guy-actions.webp'), heroArt:asset('guy-hero.webp')
  },
  minato: {
    id:'minato', name:'波风水门', shortName:'水门', skill:'飞雷神', ultimate:'飞雷神·闪光连舞',
    gearName:'闪光护额', style:'瞬移连击', mode:'金色闪光', title:['瞬身','闪耀！'],
    description:'化作一道金光，闪到对手两侧连续出招。',
    color:'#ffe484', ink:'#8a5217', ...artwork('minato')
  },
  hashirama: {
    id:'hashirama', name:'千手柱间', shortName:'柱间', skill:'木龙之术', ultimate:'木遁·树界降临',
    gearName:'森罗护甲', style:'树根束缚', mode:'木遁秘术', title:['树界','降临！'],
    description:'唤醒林间的木龙，用树根缠住地上的对手。',
    color:'#84f2c4', ink:'#136451', ...artwork('hashirama')
  },
  wukong: {
    id:'wukong', name:'孙悟空', shortName:'悟空', skill:'筋斗云', ultimate:'大圣·万里腾云',
    gearName:'祥云步履', style:'腾云俯冲', mode:'齐天大圣', title:['腾云','驾雾！'],
    description:'乘筋斗云一跃而起，落地时震开身边的对手。',
    color:'#ffbd72', ink:'#9d481f', ...artwork('wukong')
  },
  nezha: {
    id:'nezha', name:'哪吒', shortName:'哪吒', skill:'风火轮', ultimate:'红莲·焰舞九霄',
    gearName:'红莲绫', style:'回旋双击', mode:'莲花化身', title:['红莲','绽放！'],
    description:'让风火轮飞出去再飞回来，一招命中两次。',
    color:'#ff9d99', ink:'#a73243', ...artwork('nezha')
  },
  erlang: {
    id:'erlang', name:'二郎神', shortName:'二郎神', skill:'天眼神光', ultimate:'天眼·破云神辉',
    gearName:'流云战甲', style:'远程光束', mode:'显圣真君', title:['天眼','破云！'],
    description:'看准对手落地的时机，远远打出一道神光。',
    color:'#cfb3ff', ink:'#60479e', ...artwork('erlang')
  }
};

export const fighterFor = id => Object.hasOwn(FIGHTERS,id) ? FIGHTERS[id] : FIGHTERS.naruto;
export const DIFFICULTIES = [
  { name:'入门', description:'出招前会停顿，适合练习走位。', win:30, loss:10 },
  { name:'进阶', description:'会格挡和反击，留心对手的起手。', win:50, loss:15 },
  { name:'高手', description:'攻防切换更快，抓住忍术冷却的空隙。', win:75, loss:20 }
];
