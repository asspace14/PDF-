import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useStore } from '../store/useStore';
import { Trash2, FileText, ChevronRight, Folder, List } from 'lucide-react';
import { getDocument } from 'pdfjs-dist';

export const Sidebar: React.FC = () => {
    const savedPdfs = useLiveQuery(() => db.savedPDFs.orderBy('lastViewedAt').reverse().toArray());
    const { currentPdfId, outlines, setPage, setCurrentPdf, closePdf, currentPdfData, isFullscreen, isSidebarOpen } = useStore();

    const handleOpen = (pdf: any) => setCurrentPdf(pdf);

    const handleDelete = async (id: number, e: React.MouseEvent) => {
        e.stopPropagation();
        if (confirm('完全に削除しますか？')) {
            await db.savedPDFs.delete(id);
            if (currentPdfId === id) closePdf();
        }
    };

    const navigateToToc = async (dest: any) => {
        if (!currentPdfData || !dest) return;

        let targetPageNum = -1;

        if (typeof dest === 'object' && dest.isTextParsedPage) {
            targetPageNum = dest.pageNum;
        } else {
            try {
                const pdf = await getDocument({
                    data: currentPdfData.slice(0),
                    cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/',
                    cMapPacked: true,
                    standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/standard_fonts/',
                }).promise;
                let destArray = dest;
                if (typeof dest === 'string') {
                    destArray = await pdf.getDestination(dest);
                }
                if (Array.isArray(destArray) && destArray.length > 0) {
                    const pageRef = destArray[0];
                    if (!pageRef) return;
                    try {
                        const pageIndex = await pdf.getPageIndex(pageRef);
                        targetPageNum = pageIndex + 1;
                    } catch (e) {
                        console.warn("Could not find page index for ref", pageRef);
                        return;
                    }
                }
            } catch (e) {
                console.error('Failed to navigate to toc:', e);
                return;
            }
        }

        if (targetPageNum > 0) {
            // 奇数ページ（左側）になるように調整
            if (targetPageNum % 2 === 0) targetPageNum -= 1;
            setPage(Math.max(1, targetPageNum));
        }
    };

    const renderToc = (items: any[], depth = 0) => {
        return (
            <ul className={`\${depth > 0 ? 'pl-4 border-l border-gray-200 ml-2' : ''}`}>
                {items.map((item, idx) => (
                    <li key={idx} className="my-1">
                        <div
                            className="flex font-sm text-gray-700 hover:text-blue-600 hover:bg-blue-50 cursor-pointer items-start py-1 px-1 rounded transition-colors"
                            onClick={() => navigateToToc(item.dest)}
                        >
                            <ChevronRight size={14} className="mr-1 mt-0.5 flex-shrink-0 text-gray-400" />
                            <span className="text-sm leading-tight break-words">{item.title}</span>
                        </div>
                        {item.items && item.items.length > 0 && renderToc(item.items, depth + 1)}
                    </li>
                ))}
            </ul>
        );
    };

    if (isFullscreen || !isSidebarOpen) return null; // 全画面時・非表示状態の時はサイドバーを非表示

    return (
        <div className="w-80 bg-white border-r border-gray-300 flex flex-col h-full overflow-hidden shadow-sm z-10">
            <div className="flex flex-col h-1/2 border-b border-gray-200">
                <div className="p-3 bg-gray-50 border-b border-gray-200 flex items-center gap-2">
                    <Folder size={18} className="text-gray-500" />
                    <h2 className="font-semibold text-gray-700">保存済み PDF</h2>
                </div>
                <div className="flex-1 overflow-y-auto p-2">
                    {(!savedPdfs || savedPdfs.length === 0) ? (
                        <div className="text-sm text-gray-400 p-2 text-center mt-4">ファイルがありません</div>
                    ) : (
                        <ul className="space-y-1">
                            {savedPdfs.map(pdf => (
                                <li key={pdf.id}
                                    className={`flex justify-between items-center p-2 rounded cursor-pointer text-sm transition-colors \${currentPdfId === pdf.id ? 'bg-blue-100 text-blue-900 font-medium' : 'hover:bg-gray-100 text-gray-700'}`}
                                    onClick={() => handleOpen(pdf)}
                                >
                                    <div className="flex items-center gap-2 overflow-hidden">
                                        <FileText size={16} className={`flex-shrink-0 \${currentPdfId === pdf.id ? 'text-blue-500' : 'text-gray-400'}`} />
                                        <span className="truncate" title={pdf.filename}>{pdf.filename}</span>
                                    </div>
                                    <button onClick={(e) => handleDelete(pdf.id!, e)} className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-1.5 rounded transition-colors" title="削除">
                                        <Trash2 size={16} />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>

            <div className="flex flex-col h-1/2 bg-gray-50">
                <div className="p-3 border-b border-gray-200 flex items-center gap-2 bg-gray-100">
                    <List size={18} className="text-gray-500" />
                    <h2 className="font-semibold text-gray-700">目次</h2>
                </div>
                <div className="flex-1 overflow-y-auto p-3 bg-white">
                    {outlines && outlines.length > 0 ? renderToc(outlines) : (
                        <p className="text-sm text-gray-400 text-center mt-4">
                            {currentPdfId ? "目次がありません" : "PDFを選択してください"}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
};
