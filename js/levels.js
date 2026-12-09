export const WORLD = { width: 640, height: 360, ground: 312 };
export const PREPARATION = 3;

const platforms = (...pairs) => pairs.map(([x, width]) => ({ x, width, y: 184 }));
const wave = (at, layer, side, lesson) => ({ at, kind: 'wave', layer, side, lesson });
const beam = at => ({ at, kind: 'beam' });

const kitchen = [4, 14, 24, 34].flatMap((at, index) => {
  const side = index % 2 === 0 ? 1 : -1;
  return [
    wave(at, index % 2 === 0 ? 'ground' : 'air', side),
    { at: at + 3, kind: 'bubble', side: -side },
    { at: at + 6, kind: 'pad', platform: side === 1 ? 0 : 2 }
  ];
});
kitchen.push({ at: 22, kind: 'milk' });
kitchen.sort((a, b) => a.at - b.at);

export const LEVELS = [
  {
    id: 1,
    name: '荷叶操场',
    description: '跟着奶蛋学跳跃和下落。',
    duration: 30,
    helper: 'egg',
    backdrop: 'pond',
    sky: '#c9ead5',
    platforms: platforms([124, 392]),
    waveSpeed: 300,
    cues: [
      wave(4, 'ground', 1, '跳过地面水波'),
      wave(12, 'air', -1, '从荷叶上落下，躲开空中水波'),
      wave(16, 'ground', -1),
      wave(20, 'air', 1),
      wave(24, 'ground', 1),
      wave(27, 'air', -1)
    ]
  },
  {
    id: 2,
    name: '奶泡工坊',
    description: '绕开追踪泡泡，留意冒泡的平台。',
    duration: 45,
    helper: 'mouse',
    backdrop: 'workshop',
    sky: '#f9dfab',
    platforms: platforms([60, 136], [252, 136], [444, 136]),
    waveSpeed: 335,
    cues: kitchen
  },
  {
    id: 3,
    name: '捧腹大笑秀',
    description: '躲过笑声波和追着你的聚光束。',
    duration: 60,
    helper: 'young',
    backdrop: 'stage',
    sky: '#263767',
    platforms: platforms([85, 190], [365, 190]),
    waveSpeed: 370,
    phases: [
      { at: 0, label: '笑声开场' },
      { at: 20, label: '聚光时刻' },
      { at: 40, label: '全场笑翻' }
    ],
    cues: [
      wave(4, 'ground', 1),
      wave(8, 'air', -1),
      wave(12, 'ground', -1),
      wave(16, 'air', 1),
      beam(22), beam(27), beam(32), beam(37),
      wave(42, 'ground', -1), beam(45),
      wave(48, 'air', 1), beam(51),
      wave(54, 'ground', 1), beam(57)
    ]
  }
];
