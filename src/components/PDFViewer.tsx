import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/useStore';
import { getDocument } from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { db } from '../db/db';

export const PDFViewer: React.FC = () => {
    const { currentPdfData, currentPdfId, currentPage, totalPages, zoomLevel, fitToWidth, setPage, isFullscreen } = useStore();
    const containerRef = useRef<HTMLDivElement>(null);
    const leftCanvasRef = useRef<HTMLCanvasElement>(null);
    const rightCanvasRef = useRef<HTMLCanvasElement>(null);

    const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
    const lastScrollTime = useRef<number>(0);

    // ページ遷移時にスクロール位置をトップに戻す
    useEffect(() => {
        if (containerRef.current) containerRef.current.scrollTop = 0;
    }, [currentPage]);

    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
        const now = Date.now();
        if (now - lastScrollTime.current < 600) return;

        const target = e.currentTarget;
        // 全画面時ははみ出さないため、常にスクロールでページ移動させる
        const isAtBottom = isFullscreen || (target.scrollHeight - target.scrollTop - target.clientHeight < 5);
        const isAtTop = isFullscreen || (target.scrollTop <= 1);

        if (e.deltaY > 0 && isAtBottom) {
            if (currentPage < totalPages) {
                setPage(Math.min(totalPages, currentPage + 2));
                lastScrollTime.current = now;
            }
        } else if (e.deltaY < 0 && isAtTop) {
            if (currentPage > 1) {
                setPage(Math.max(1, currentPage - 2));
                lastScrollTime.current = now;
            }
        }
    };

    useEffect(() => {
        let isMounted = true;
        if (!currentPdfData) {
            setPdfDoc(null);
            return;
        }
        const loadPdf = async () => {
            try {
                const task = getDocument({
                    data: currentPdfData.slice(0),
                    cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/',
                    cMapPacked: true,
                    standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/standard_fonts/',
                });
                const doc = await task.promise;
                if (isMounted) setPdfDoc(doc);
            } catch (err) {
                console.error('Failed to load PDF in PDFViewer', err);
            }
        };
        loadPdf();
        return () => { isMounted = false; };
    }, [currentPdfData]);

    // DBの閲覧情報更新
    useEffect(() => {
        if (currentPdfId) {
            db.savedPDFs.update(currentPdfId, { lastPage: currentPage, lastViewedAt: Date.now() });
        }
    }, [currentPage, currentPdfId]);

    useEffect(() => {
        if (!pdfDoc) return;

        let isCancelled = false;
        const renderTasks = { left: null as any, right: null as any };

        const renderPage = async (pageNum: number, canvas: HTMLCanvasElement | null, side: 'left' | 'right') => {
            if (!canvas) return;
            if (pageNum > pdfDoc.numPages) {
                // 余ったページは空白表示
                const ctx = canvas.getContext('2d');
                if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
                canvas.style.display = 'none';
                return;
            } else {
                canvas.style.display = 'block';
            }

            try {
                const page = await pdfDoc.getPage(pageNum);
                if (isCancelled) return;

                let scale = zoomLevel;
                if (isFullscreen && containerRef.current) {
                    // 全画面時: 画面の高さ、または幅（見開きなので/2）に完全に収まるようにスケールを計算する
                    const tempViewport = page.getViewport({ scale: 1.0 });
                    const scaleHeight = containerRef.current.clientHeight / tempViewport.height;
                    const scaleWidth = (containerRef.current.clientWidth / 2) / tempViewport.width;
                    scale = Math.min(scaleHeight, scaleWidth);
                } else if (fitToWidth && containerRef.current) {
                    // コンテナ幅の半分から余白を引いた分を1ページ分とする
                    const tempViewport = page.getViewport({ scale: 1.0 });
                    scale = (containerRef.current.clientWidth / 2 - 20) / tempViewport.width;
                }

                // 実際の描画スケールを保持し、ズームイン・アウトの基準値にする
                useStore.getState().setRenderedScale(scale);

                const viewport = page.getViewport({ scale });
                // 標準ディスプレイでもくっきりと表示するため、描画解像度の最低倍率を2.0にする
                const outputScale = Math.max(window.devicePixelRatio || 1, 2.0);

                const targetWidth = Math.floor(viewport.width * outputScale);
                const targetHeight = Math.floor(viewport.height * outputScale);
                const styleWidth = Math.floor(viewport.width) + "px";
                const styleHeight = Math.floor(viewport.height) + "px";

                // 裏でオフスクリーンキャンバスに描画（チラつき防止のダブルバッファリング）
                const offscreenCanvas = document.createElement('canvas');
                offscreenCanvas.width = targetWidth;
                offscreenCanvas.height = targetHeight;

                const transform = outputScale !== 1
                    ? [outputScale, 0, 0, outputScale, 0, 0]
                    : undefined;

                const renderContext: any = {
                    canvasContext: offscreenCanvas.getContext('2d')!,
                    transform: transform,
                    viewport: viewport
                };
                const renderTask = page.render(renderContext);
                renderTasks[side] = renderTask;
                await renderTask.promise;

                if (!isCancelled) {
                    canvas.width = targetWidth;
                    canvas.height = targetHeight;
                    canvas.style.width = styleWidth;
                    canvas.style.height = styleHeight;
                    const ctx = canvas.getContext('2d');
                    if (ctx) {
                        ctx.drawImage(offscreenCanvas, 0, 0);
                    }
                }
            } catch (err: any) {
                if (err?.name === 'RenderingCancelledException') return;
                if (!isCancelled) console.error(`Error rendering page ${pageNum}:`, err);
            }
        };

        renderPage(currentPage, leftCanvasRef.current, 'left');
        renderPage(currentPage + 1, rightCanvasRef.current, 'right');

        return () => {
            isCancelled = true;
            if (renderTasks.left) renderTasks.left.cancel();
            if (renderTasks.right) renderTasks.right.cancel();
        };
    }, [pdfDoc, currentPage, zoomLevel, fitToWidth]);

    if (!currentPdfData) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center bg-gray-200 text-gray-500 gap-4">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="text-lg">PDFファイルを選択して読み込んでください</p>
            </div>
        );
    }

    return (
        <div ref={containerRef} className={`flex-1 flex justify-center ${isFullscreen ? 'bg-black overflow-hidden items-center' : 'overflow-auto bg-gray-500 py-6 px-4'}`} onWheel={handleWheel}>
            <div className={`flex gap-1 bg-white h-fit transition-transform ${isFullscreen ? '' : 'shadow-2xl'}`}>
                <canvas ref={leftCanvasRef} className="block border-r border-gray-200" />
                <canvas ref={rightCanvasRef} className="block" />
            </div>
        </div>
    );
};
