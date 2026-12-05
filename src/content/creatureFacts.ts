import type { CreatureId } from './world';

type FactSource = { name: string; url: string };
type FactGroup = { source: FactSource; facts: readonly string[] };
export type CreatureFact = { text: string; source: FactSource };

const groups: Partial<Record<CreatureId, FactGroup>> = {
  ladybug: {
    source: { name: 'University of Maryland Extension', url: 'https://extension.umd.edu/resource/ladybugs-or-ladybird-beetles' },
    facts: [
      'Có loài bọ rùa màu đen với hai chấm đỏ, và cũng có loài chẳng có chấm nào.',
      'Cả bọ rùa trưởng thành lẫn ấu trùng của nhiều loài đều săn rệp cây.',
      'Ấu trùng bọ rùa có thân dài, dẹt và trông như một con cá sấu tí hon.',
    ],
  },
  butterfly: {
    source: { name: 'American Museum of Natural History', url: 'https://www.amnh.org/exhibitions/butterflies/anatomy' },
    facts: [
      'Bướm có thể nếm bằng các tế bào cảm nhận vị trên bàn chân.',
      'Khi nghỉ ăn, bướm cuộn chiếc vòi hút mật lại như một cuộn dây nhỏ.',
      'Màu sắc và hoa văn trên cánh bướm đến từ những chiếc vảy li ti.',
    ],
  },
  snail: {
    source: { name: 'University of Florida IFAS Extension', url: 'https://ask.ifas.ufl.edu/publication/IN893' },
    facts: [
      'Ở nhiều loài ốc sên trên cạn, mắt nằm ngay đầu đôi xúc tu dài.',
      'Trong miệng ốc sên có một dải răng nhỏ hoạt động như chiếc giũa để cạo thức ăn.',
      'Ốc sên có thể thu xúc tu vào trong đầu rồi duỗi ra trở lại.',
    ],
  },
  grasshopper: {
    source: { name: 'University of Wyoming Entomology', url: 'https://www.uwyo.edu/entomology/grasshoppers/field-guide/index.html' },
    facts: [
      'Ở nhiều loài châu chấu, cơ quan nghe nằm ở hai bên đốt bụng đầu tiên.',
      'Một số loài châu chấu phát tiếng bằng cách cọ chân sau vào cánh trước.',
      'Có loài châu chấu tạo tiếng lách tách bằng cánh sau ngay khi đang bay.',
    ],
  },
  dragonfly: {
    source: { name: 'Smithsonian Gardens', url: 'https://gardens.si.edu/exhibitions/traveling/habitat/dragonflies/' },
    facts: [
      'Chuồn chuồn trải qua phần lớn vòng đời dưới nước trước khi mọc cánh.',
      'Chuồn chuồn trưởng thành săn côn trùng đang bay, trong đó có muỗi.',
      'Chuồn chuồn có mặt trên mọi châu lục trừ Nam Cực.',
    ],
  },
};

export function pickCreatureFact(species: CreatureId, random = Math.random): CreatureFact | undefined {
  const group = groups[species];
  if (!group) return;
  return { text: group.facts[Math.floor(random() * group.facts.length)], source: group.source };
}
