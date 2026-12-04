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

export const lessons: Partial<Record<string, Lesson>> = {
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
};
