import { createRoot } from 'react-dom/client';
import { Trial } from '../a/Trial';
import { createEnvironmentTrial } from './environment';

createRoot(document.getElementById('root')!).render(
  <>
    <Trial createEnvironment={createEnvironmentTrial} />
    <p><a href="./probe.html">Kiểm tra riêng mô hình bằng ảnh có sẵn</a></p>
  </>,
);
