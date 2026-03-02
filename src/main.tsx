import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { GlobalWorkerOptions } from 'pdfjs-dist';

// ワーカーのパス指定（ローカルのバンドラーを通さず直接CDNから取得することで、内部で呼ばれるWasmファイル等の404を防ぐ）
GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
