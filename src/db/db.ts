import Dexie from 'dexie';
import type { Table } from 'dexie';

export interface SavedPDF {
  id?: number;
  filename: string;
  size: number;
  timestamp: number;
  lastViewedAt: number;
  totalPages: number;
  lastPage: number;
  fileData: ArrayBuffer;
  outlines: any[]; // 抽出済み目次データ
}

export class PDFDatabase extends Dexie {
  savedPDFs!: Table<SavedPDF>;

  constructor() {
    super('PDFViewerDB');
    this.version(1).stores({
      savedPDFs: '++id, filename, timestamp, lastViewedAt'
    });
  }
}

export const db = new PDFDatabase();
