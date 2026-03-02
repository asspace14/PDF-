import React, { useRef } from 'react';
import { useStore } from '../store/useStore';
import { db } from '../db/db';
import { getDocument } from 'pdfjs-dist';
import { Upload, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize, Expand, List, Menu } from 'lucide-react';

export const Toolbar: React.FC = () => {
    const {
        currentPdfData, currentPdfId, currentPage, totalPages,
        setPage, setZoom, setFitToWidth, setOutlines, setCurrentPdf, renderedScale,
        isFullscreen, setIsFullscreen, isSidebarOpen, setIsSidebarOpen
    } = useStore();

    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file || file.type !== 'application/pdf') {
            alert('PDFファイルを選択してください。');
            return;
        }

        try {
            const buffer = await file.arrayBuffer();
            const loadingTask = getDocument({
                data: buffer.slice(0), // PDF.jsがWorkerに転送してしまうため、複製を渡す
                cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/',
                cMapPacked: true,
                standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/standard_fonts/',
            });
            const pdf = await loadingTask.promise;
            const numPages = pdf.numPages;

            const newPdf = {
                filename: file.name,
                size: file.size,
                timestamp: Date.now(),
                lastViewedAt: Date.now(),
                totalPages: numPages,
                lastPage: 1,
                fileData: buffer,
                outlines: []
            };

            const id = await db.savedPDFs.add(newPdf);
            setCurrentPdf({ ...newPdf, id });

        } catch (err: any) {
            console.error('PDF Load Error:', err);
            alert(`PDFの読み込みに失敗しました。ファイルが壊れている可能性があります。詳細: ${err.message || ''}`);
        }

        // reset
        event.target.value = '';
    };

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch((err) => {
                console.error(`Error attempting to enable fullscreen: ${err.message}`);
                alert("ブラウザが全画面表示をサポートしていません。");
            });
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            }
        }
    };

    React.useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, [setIsFullscreen]);

    const extractTocFromText = async (pdf: any) => {
        const generatedOutlines: any[] = [];
        const maxPages = Math.min(pdf.numPages, 30); // 最初の30ページを検索対象とする

        for (let i = 1; i <= maxPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();

            const linesMap = new Map<number, string[]>();
            for (const item of textContent.items) {
                if ('str' in item && 'transform' in item) {
                    // Y座標でグルーピング（誤差を吸収するため5pt単位で丸める）
                    const y = Math.round(item.transform[5] / 5) * 5;
                    if (!linesMap.has(y)) linesMap.set(y, []);
                    linesMap.get(y)!.push(item.str);
                }
            }

            // Y座標の降順（上から下）にソート
            const sortedY = Array.from(linesMap.keys()).sort((a, b) => b - a);
            for (const y of sortedY) {
                const lineStr = linesMap.get(y)!.join('').trim();
                // 「1 はじめに ....... 5」のようなパターンを抽出する正規表現
                const match = lineStr.match(/^(.+?)(?:\s|\.|・|-|_)+([0-9]+)$/);
                if (match) {
                    const title = match[1].trim();
                    const targetPageNum = parseInt(match[2], 10);
                    // フィルタリング（短すぎる、長すぎる、数字だけのタイトル、存在しないページ番号は除外）
                    if (title.length > 1 && title.length < 80 && targetPageNum > 0 && targetPageNum <= pdf.numPages) {
                        if (!title.match(/^[0-9]+$/)) {
                            generatedOutlines.push({
                                title: `${title} (p.${targetPageNum})`,
                                dest: { isTextParsedPage: true, pageNum: targetPageNum },
                                items: []
                            });
                        }
                    }
                }
            }
        }

        return generatedOutlines.length > 0 ? generatedOutlines : null;
    };

    const generateToc = async () => {
        if (!currentPdfData || !currentPdfId) return;
        try {
            const loadingTask = getDocument({
                data: currentPdfData.slice(0),
                cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/',
                cMapPacked: true,
                standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/standard_fonts/',
            });
            const pdf = await loadingTask.promise;
            let outline: any[] = await pdf.getOutline() || [];

            if (outline.length === 0) {
                const parsedOutline = await extractTocFromText(pdf);
                if (!parsedOutline || parsedOutline.length === 0) {
                    alert('目次が見つかりません。テキスト解析でも抽出できませんでした。');
                    return;
                } else {
                    console.log('テキスト解析による目次を生成しました');
                    outline = parsedOutline;
                }
            }

            setOutlines(outline);
            await db.savedPDFs.update(currentPdfId, { outlines: outline });
        } catch (e) {
            console.error(e);
            alert('目次取得処理に失敗しました。');
        }
    };

    if (isFullscreen) return null; // 全画面時はツールバーを非表示

    return (
        <div className="flex items-center justify-between p-2 bg-gray-100 border-b border-gray-300">
            <div className="flex gap-2">
                <button
                    className="flex items-center justify-center p-2 bg-white border border-gray-300 rounded hover:bg-gray-50 transition text-gray-700"
                    onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                    title="サイドバー切り替え"
                >
                    <Menu size={18} />
                </button>
                <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                />
                <button className="flex items-center gap-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition" onClick={() => fileInputRef.current?.click()}>
                    <Upload size={18} /> 読み込む
                </button>
                <button disabled={!currentPdfData} className="flex items-center gap-1 px-4 py-2 bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 transition text-gray-700" onClick={generateToc}>
                    <List size={18} /> 目次を生成
                </button>
            </div>

            <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                    <button
                        disabled={!currentPdfData || currentPage <= 1}
                        className="p-1.5 border border-gray-300 rounded bg-white hover:bg-gray-50 disabled:opacity-50 transition text-gray-700"
                        onClick={() => setPage(Math.max(1, currentPage - 2))}
                    >
                        <ChevronLeft size={18} />
                    </button>
                    <span className="text-sm min-w-[80px] text-center font-medium text-gray-700">
                        {currentPdfData ? `${currentPage} - ${Math.min(currentPage + 1, totalPages)} / ${totalPages}` : '- / -'}
                    </span>
                    <button
                        disabled={!currentPdfData || currentPage >= totalPages}
                        className="p-1.5 border border-gray-300 rounded bg-white hover:bg-gray-50 disabled:opacity-50 transition text-gray-700"
                        onClick={() => setPage(Math.min(totalPages, currentPage + 2))}
                    >
                        <ChevronRight size={18} />
                    </button>
                </div>

                <div className="flex gap-1 border-l pl-4 border-gray-300">
                    <button disabled={!currentPdfData} className="p-1.5 border border-gray-300 rounded bg-white hover:bg-gray-50 disabled:opacity-50 transition text-gray-700" onClick={() => setZoom(renderedScale * 1.2)} title="ズームイン">
                        <ZoomIn size={18} />
                    </button>
                    <button disabled={!currentPdfData} className="p-1.5 border border-gray-300 rounded bg-white hover:bg-gray-50 disabled:opacity-50 transition text-gray-700" onClick={() => setZoom(renderedScale / 1.2)} title="ズームアウト">
                        <ZoomOut size={18} />
                    </button>
                    <button disabled={!currentPdfData} className="p-1.5 border border-gray-300 rounded bg-white hover:bg-gray-50 disabled:opacity-50 transition text-gray-700" onClick={() => setFitToWidth(true)} title="画面幅に合わせる">
                        <Maximize size={18} />
                    </button>
                    <button disabled={!currentPdfData} className="p-1.5 border border-gray-300 rounded bg-white hover:bg-gray-50 disabled:opacity-50 transition text-gray-700" onClick={toggleFullscreen} title="全画面モード">
                        <Expand size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
};
