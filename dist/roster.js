const asset = filename => new URL('./assets/' + filename, import.meta.url).href;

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
  }
};

export const fighterFor = id => Object.hasOwn(FIGHTERS,id) ? FIGHTERS[id] : FIGHTERS.naruto;
export const DIFFICULTIES = [
  { name:'入门', description:'出招前会停顿，适合练习走位。', win:30, loss:10 },
  { name:'进阶', description:'会格挡和反击，留心对手的起手。', win:50, loss:15 },
  { name:'高手', description:'攻防切换更快，抓住忍术冷却的空隙。', win:75, loss:20 }
];
