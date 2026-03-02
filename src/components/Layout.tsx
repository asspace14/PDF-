import React from 'react';
import { Sidebar } from './Sidebar';
import { Toolbar } from './Toolbar';
import { PDFViewer } from './PDFViewer';

export const Layout: React.FC = () => {
    return (
        <div className="flex flex-col h-screen w-screen bg-gray-100 overflow-hidden text-gray-800 font-sans">
            <Toolbar />
            <div className="flex flex-1 overflow-hidden">
                <Sidebar />
                <PDFViewer />
            </div>
        </div>
    );
};

export default Layout;
