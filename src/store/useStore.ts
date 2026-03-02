import { create } from 'zustand';
import type { SavedPDF } from '../db/db';

interface StoreState {
    currentPdfId: number | null;
    currentPdfData: ArrayBuffer | null;
    currentPage: number;
    totalPages: number;
    zoomLevel: number;
    renderedScale: number;
    fitToWidth: boolean;
    isFullscreen: boolean;
    isSidebarOpen: boolean;
    outlines: any[];

    setCurrentPdf: (pdf: SavedPDF) => void;
    setPage: (page: number) => void;
    setZoom: (zoom: number) => void;
    setFitToWidth: (fit: boolean) => void;
    setRenderedScale: (scale: number) => void;
    setIsFullscreen: (fullscreen: boolean) => void;
    setIsSidebarOpen: (isOpen: boolean) => void;
    setOutlines: (outlines: any[]) => void;
    closePdf: () => void;
}

export const useStore = create<StoreState>((set) => ({
    currentPdfId: null,
    currentPdfData: null,
    currentPage: 1,
    totalPages: 0,
    zoomLevel: 1.0,
    renderedScale: 1.0,
    fitToWidth: false,
    isFullscreen: false,
    isSidebarOpen: true,
    outlines: [],

    setCurrentPdf: (pdf) => set({
        currentPdfId: pdf.id!,
        currentPdfData: pdf.fileData,
        currentPage: pdf.lastPage || 1,
        totalPages: pdf.totalPages,
        outlines: pdf.outlines || [],
        zoomLevel: 1.0,
        renderedScale: 1.0,
        fitToWidth: true,
    }),
    setPage: (page) => set({ currentPage: page }),
    setZoom: (zoom) => set({ zoomLevel: zoom, fitToWidth: false }),
    setFitToWidth: (fit) => set({ fitToWidth: fit, zoomLevel: 1.0 }),
    setRenderedScale: (scale) => set({ renderedScale: scale }),
    setIsFullscreen: (fullscreen) => set({ isFullscreen: fullscreen }),
    setIsSidebarOpen: (isOpen) => set({ isSidebarOpen: isOpen }),
    setOutlines: (outlines) => set({ outlines }),
    closePdf: () => set({
        currentPdfId: null,
        currentPdfData: null,
        currentPage: 1,
        totalPages: 0,
        outlines: [],
    })
}));
