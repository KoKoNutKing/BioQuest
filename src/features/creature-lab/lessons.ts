export type Part = {
  node: string;
  name: string;
  observation: string;
  offset: [number, number, number];
  snapRadius: number;
};
export type Lesson = {
  parts: readonly Part[];
  boardWidth: number;
  boardHeight: number;
  observationDistance: number;
  prompt: string;
};

export const lessons: Record<CreatureId, Lesson> = {
  crab: {
    boardWidth: 8.4,
    boardHeight: 6.3,
    observationDistance: 5.8,
    prompt: 'Đếm bốn đôi chân bò và tìm đôi chân trước mang càng. Quan sát lớp mai cứng trên lưng.',
    parts: [
      { node: 'carapace', name: 'Mai cua', observation: 'Mai là phần vỏ cứng che lưng cua.', offset: [0, 0, -2.05], snapRadius: 0.45 },
      { node: 'claws', name: 'Đôi càng', observation: 'Cua dùng càng để kẹp thức ăn và tự vệ.', offset: [0, 0, 2.15], snapRadius: 0.46 },
      { node: 'walking_legs', name: 'Cụm tám chân bò', observation: 'Nhiều loài cua thường bò ngang nhờ các chân ở hai bên thân.', offset: [2.2, 0, 0], snapRadius: 0.46 },
    ],
  },
  ladybug: {
    boardWidth: 7.4,
    boardHeight: 6.2,
    observationDistance: 4.6,
    prompt: 'Tìm đường ráp giữa hai cánh cứng. Xoay xuống phía dưới và đếm xem bọ rùa có mấy chân.',
    parts: [
      { node: 'head', name: 'Đầu', observation: 'Tìm đôi râu ở phía trước thân.', offset: [-2.35, 0, 0], snapRadius: 0.42 },
      { node: 'shell', name: 'Cặp cánh cứng', observation: 'Hai nửa màu đỏ bảo vệ đôi cánh bay bên dưới.', offset: [2.4, 0, 0], snapRadius: 0.48 },
      { node: 'legs', name: 'Cụm sáu chân', observation: 'Ba đôi chân nối với phần ngực.', offset: [0, 0, 2], snapRadius: 0.48 },
    ],
  },
  butterfly: {
    boardWidth: 8.4,
    boardHeight: 5.8,
    observationDistance: 5.7,
    prompt: 'Quan sát hai bên thân. Mỗi bên có một cánh trước và một cánh sau. Xoay mô hình để tìm cả ba đôi chân.',
    parts: [
      { node: 'wing_left', name: 'Cụm cánh trái', observation: 'Tìm hai cánh màu tím ở bên trái của bướm.', offset: [-1.95, 0, 0], snapRadius: 0.43 },
      { node: 'wing_right', name: 'Cụm cánh phải', observation: 'Quan sát cánh trước và cánh sau phía bên phải.', offset: [1.95, 0, 0], snapRadius: 0.43 },
      { node: 'legs', name: 'Cụm sáu chân', observation: 'Nhìn xuống dưới thân để tìm chỗ gắn các chân.', offset: [0, 0, 2], snapRadius: 0.42 },
    ],
  },
  snail: {
    boardWidth: 6.8,
    boardHeight: 5.3,
    observationDistance: 3.9,
    prompt: 'Tìm đường xoắn trên vỏ. Xoay mô hình để quan sát bàn chân dẹt dưới thân và hai đôi xúc tu.',
    parts: [
      { node: 'shell', name: 'Vỏ xoắn', observation: 'Vỏ cứng bảo vệ phần thân mềm. Ốc có thể co vào trong vỏ.', offset: [-2.1, 0, -0.3], snapRadius: 0.34 },
      { node: 'foot', name: 'Chân cơ', observation: 'Chân cơ co theo từng đợt để đẩy ốc trườn về phía trước trên lớp chất nhầy.', offset: [2.1, 0, 0], snapRadius: 0.34 },
      { node: 'tentacles', name: 'Xúc tu', observation: 'Mắt nằm ở đầu đôi xúc tu dài. Đôi ngắn giúp ốc cảm nhận môi trường quanh đầu.', offset: [0, 0, 1.3], snapRadius: 0.3 },
    ],
  },
  grasshopper: {
    boardWidth: 6.8,
    boardHeight: 5.3,
    observationDistance: 4,
    prompt: 'So sánh độ to của ba đôi chân. Xoay mô hình để tìm hai râu và cặp cánh xếp dọc lưng.',
    parts: [
      { node: 'antennae', name: 'Đôi râu', observation: 'Châu chấu dùng râu để nhận biết mùi và chạm vào vật ở phía trước.', offset: [0, 0, 1.25], snapRadius: 0.3 },
      { node: 'hind_legs', name: 'Đôi chân sau', observation: 'Phần đùi to chứa cơ khỏe giúp duỗi chân nhanh khi bật nhảy.', offset: [-2.1, 0, 0], snapRadius: 0.35 },
      { node: 'wings', name: 'Cụm cánh', observation: 'Ở nhiều loài châu chấu trưởng thành, cánh trước hẹp che cánh sau xếp bên dưới khi đậu.', offset: [2.1, 0, -0.2], snapRadius: 0.34 },
    ],
  },
  dragonfly: {
    boardWidth: 7,
    boardHeight: 6.3,
    observationDistance: 5.7,
    prompt: 'Nhìn từ trên để đếm bốn cánh rồi xoay về phía đầu để tìm hai mắt lớn.',
    parts: [
      { node: 'eyes', name: 'Mắt kép', observation: 'Mỗi mắt kép gồm nhiều đơn vị nhỏ, giúp chuồn chuồn nhìn quanh và phát hiện chuyển động.', offset: [-2, 0, 0.5], snapRadius: 0.34 },
      { node: 'wings', name: 'Hai đôi cánh', observation: 'Một đôi cánh trước và một đôi cánh sau đều gắn vào ngực. Chúng có thể chuyển động khác nhịp khi bay.', offset: [0, 0, -1.75], snapRadius: 0.37 },
      { node: 'abdomen', name: 'Bụng', observation: 'Phần bụng dài phía sau ngực có nhiều đốt nối tiếp nhau.', offset: [2.2, 0, 0.95], snapRadius: 0.34 },
    ],
  },
};
import type { CreatureId } from '../../content/world';
