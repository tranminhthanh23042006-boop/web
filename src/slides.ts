import type { FlavorId } from './firebase';

export interface SlideSpec {
  id: FlavorId;
  name: string;
  shortName: string;
  pill: string;
  headline: [string, string];
  body: [string, string];
  alt: string;
  price: number;
  stage: string;
  ink: string;
  muted: string;
  pillColor: string;
  fill: string;
  fillInk: string;
  line: string;
  lineInk: string;
  navInk: string;
  plateSrc: string;
  canBox: { x: number; y: number; w: number; h: number };
  notes: {
    volume: string;
    calories: string;
    profile: string;
    serving: string;
    ingredients: string;
    story: string;
  };
}

export function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')}₫`;
}

export const SLIDES: SlideSpec[] = [
  {
    id: 'pepsi-classic',
    name: 'Pepsi Nguyên Bản',
    shortName: 'Nguyên Bản',
    pill: 'VỊ COLA NGUYÊN BẢN',
    headline: ['Pepsi', 'Nguyên Bản'],
    body: [
      'Hương cola sảng khoái bùng nổ gas mạnh, ướp lạnh trọn vị kinh điển.',
      'Bật nắp. Bùng chất riêng.',
    ],
    alt: 'Lon Pepsi Nguyên Bản ướp lạnh đọng sương bên cạnh ly cola đầy đá viên nổi trong studio ánh xanh dương',
    price: 12000,
    stage: '#020a1f',
    ink: '#eef4ff',
    muted: '#b8cbe8',
    pillColor: '#60a5fa',
    fill: '#2563eb',
    fillInk: '#ffffff',
    line: '#60a5fa',
    lineInk: '#ffffff',
    navInk: '#ffffff',
    plateSrc: '/src/assets/images/pepsi_classic_stage_1796796163266.jpg',
    canBox: { x: 0.355, y: 0.2, w: 0.155, h: 0.54 },
    notes: {
      volume: '320 ml lon nhôm cao',
      calories: '138 kcal / lon',
      profile: 'Cola đậm đà, hậu vị cam chanh nhẹ, bọt gas mịn dày',
      serving: 'Ngon nhất khi uống lạnh ở 4°C cùng đá viên',
      ingredients: 'Nước bão hòa CO₂, đường mía, màu thực phẩm, hương cola tự nhiên, caffeine',
      story:
        'Công thức Pepsi kinh điển mang lại cảm giác sảng khoái tức thì với lớp bọt gas căng tràn, lý tưởng cho mọi bữa tiệc và khoảnh khắc năng động.',
    },
  },
  {
    id: 'pepsi-zero',
    name: 'Pepsi Không Calo',
    shortName: 'Không Calo',
    pill: 'KHÔNG ĐƯỜNG · 0 CALO',
    headline: ['Pepsi', 'Không Calo'],
    body: [
      'Trọn vị cola đậm chất sảng khoái với 0 đường và 0 calo mỗi lon.',
      'Tối đa vị ngon. Không lo đường.',
    ],
    alt: 'Lon Pepsi Không Calo màu đen nhám đọng sương bên cạnh ly cola có đá và làn khói lạnh trong studio tối',
    price: 12000,
    stage: '#05070a',
    ink: '#f1f5f9',
    muted: '#cbd5e1',
    pillColor: '#93c5fd',
    fill: '#e2e8f0',
    fillInk: '#090d16',
    line: '#93c5fd',
    lineInk: '#ffffff',
    navInk: '#ffffff',
    plateSrc: '/src/assets/images/pepsi_zero_stage_1796796164285.jpg',
    canBox: { x: 0.345, y: 0.19, w: 0.155, h: 0.57 },
    notes: {
      volume: '320 ml lon nhôm cao',
      calories: '0 kcal · 0 g đường',
      profile: 'Cola sắc nét, thanh nhẹ, dư vị mát lạnh sảng khoái',
      serving: 'Ướp lạnh sâu 2–4°C trước khi bật nắp',
      ingredients: 'Nước bão hòa CO₂, chất tạo ngọt không sinh năng lượng, hương cola tự nhiên, caffeine',
      story:
        'Thiết kế lon đen nhám tối giản dành cho lối sống hiện đại: giữ nguyên cảm giác bật gas mạnh mẽ nhưng hoàn toàn không đường, không calo.',
    },
  },
  {
    id: 'pepsi-lime',
    name: 'Pepsi Vị Chanh',
    shortName: 'Vị Chanh',
    pill: 'CHANH TƯƠI KHÔNG CALO',
    headline: ['Pepsi', 'Vị Chanh'],
    body: [
      'Hòa quyện vị cola mát lạnh cùng hương chanh tươi thanh mát bùng vị.',
      'Chua thanh nhẹ. Sảng khoái tức thì.',
    ],
    alt: 'Lon Pepsi Vị Chanh đen xanh lá đọng sương bên cạnh ly cola có lát chanh tươi và đá viên bay xung quanh',
    price: 12500,
    stage: '#020d08',
    ink: '#ecfdf5',
    muted: '#b9e4ce',
    pillColor: '#a3e635',
    fill: '#84cc16',
    fillInk: '#071303',
    line: '#a3e635',
    lineInk: '#ffffff',
    navInk: '#ffffff',
    plateSrc: '/src/assets/images/pepsi_lime_stage_1796796166279.jpg',
    canBox: { x: 0.345, y: 0.21, w: 0.145, h: 0.65 },
    notes: {
      volume: '320 ml lon nhôm cao',
      calories: '0 kcal · 0 g đường',
      profile: 'Vỏ chanh xanh thơm nồng, hậu vị cola mát rượi',
      serving: 'Thêm một lát chanh tươi và nhiều đá viên',
      ingredients: 'Nước bão hòa CO₂, hương chanh tự nhiên, hương cola, caffeine',
      story:
        'Lấy cảm hứng từ ly cola vắt chanh tươi quen thuộc, Pepsi Vị Chanh mang đến cú hích chua thanh mát lạnh xua tan nắng nóng ngay ngụm đầu tiên.',
    },
  },
  {
    id: 'pepsi-cherry',
    name: 'Pepsi Vị Anh Đào',
    shortName: 'Anh Đào',
    pill: 'HƯƠNG ANH ĐÀO MỌNG',
    headline: ['Pepsi', 'Anh Đào'],
    body: [
      'Sắc anh đào chín mọng quyện cùng cola đậm đà, ngọt ngào đầy cuốn hút.',
      'Thơm lừng. Táo bạo và khác biệt.',
    ],
    alt: 'Lon Pepsi Vị Anh Đào xanh đỏ anh đào bên cạnh ly cola đá với những trái anh đào bóng mọng bay trong studio',
    price: 13500,
    stage: '#160208',
    ink: '#fff1f2',
    muted: '#f5c2cb',
    pillColor: '#fb7185',
    fill: '#e11d48',
    fillInk: '#ffffff',
    line: '#fb7185',
    lineInk: '#ffffff',
    navInk: '#ffffff',
    plateSrc: '/src/assets/images/pepsi_cherry_stage_1796796166028.jpg',
    canBox: { x: 0.345, y: 0.24, w: 0.16, h: 0.58 },
    notes: {
      volume: '320 ml lon nhôm cao',
      calories: '150 kcal / lon',
      profile: 'Anh đào đỏ chín mọng, ngọt đậm, hòa quyện cola gas mạnh',
      serving: 'Rót chậm qua đá viên lớn để giữ hương trái cây',
      ingredients: 'Nước bão hòa CO₂, đường mía, hương anh đào tự nhiên, hương cola, caffeine',
      story:
        'Phiên bản Pepsi Wild Cherry được yêu thích toàn cầu với nốt hương anh đào mọng nước ôm trọn vị cola cổ điển đầy quyến rũ.',
    },
  },
  {
    id: 'pepsi-mango',
    name: 'Pepsi Vị Xoài',
    shortName: 'Vị Xoài',
    pill: 'XOÀI CHÍN NHIỆT ĐỚI',
    headline: ['Pepsi', 'Vị Xoài'],
    body: [
      'Vị xoài chín vàng nhiệt đới kết hợp hoàn hảo cùng chất gas sảng khoái.',
      'Ngọt dịu. Bừng sức sống mùa hè.',
    ],
    alt: 'Lon Pepsi Vị Xoài cam vàng xanh dương bên cạnh ly cola ánh vàng đá viên cùng những khối xoài chín bay xung quanh',
    price: 13500,
    stage: '#110902',
    ink: '#fffbeb',
    muted: '#f3d8b0',
    pillColor: '#fbbf24',
    fill: '#f59e0b',
    fillInk: '#170d02',
    line: '#fbbf24',
    lineInk: '#ffffff',
    navInk: '#ffffff',
    plateSrc: '/src/assets/images/pepsi_mango_stage_1796796167760.jpg',
    canBox: { x: 0.365, y: 0.16, w: 0.14, h: 0.61 },
    notes: {
      volume: '320 ml lon nhôm cao',
      calories: '140 kcal / lon',
      profile: 'Xoài chín ngọt thơm, cola mượt mà, hậu vị nhiệt đới',
      serving: 'Ngon tuyệt khi dùng lạnh kèm đá viên giòn',
      ingredients: 'Nước bão hòa CO₂, nước ép xoài cô đặc, đường mía, hương cola, caffeine',
      story:
        'Sự kết hợp bất ngờ giữa xoài chín nhiệt đới mọng nước và vị cola mát lạnh tạo nên trải nghiệm giải khát rực rỡ đầy hứng khởi.',
    },
  },
];
