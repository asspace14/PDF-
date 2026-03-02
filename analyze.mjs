import fs from 'fs';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

const pdfPath = "C:\\\\Users\\\\as_1-\\\\Downloads\\\\非エンジニアのためのAIコーディングの教科書.pdf";

async function analyzePDF() {
    try {
        const data = new Uint8Array(fs.readFileSync(pdfPath));
        const loadingTask = pdfjsLib.getDocument({
            data: data,
            standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/',
            cMapUrl: 'node_modules/pdfjs-dist/cmaps/',
            cMapPacked: true,
        });

        const doc = await loadingTask.promise;
        console.log(`Number of pages: ${doc.numPages}`);

        for (let i = 1; i <= Math.min(10, doc.numPages); i++) {
            const page = await doc.getPage(i);
            const ops = await page.getOperatorList();

            let imageCount = 0;
            for (let j = 0; j < ops.fnArray.length; j++) {
                if (ops.fnArray[j] === pdfjsLib.OPS.paintImageXObject || ops.fnArray[j] === pdfjsLib.OPS.paintInlineImageXObject || ops.fnArray[j] === pdfjsLib.OPS.paintJpegXObject) {
                    imageCount++;
                    const args = ops.argsArray[j];
                    const imgName = args[0];
                    if (imgName) {
                        try {
                            const img = await page.objs.get(imgName);
                            console.log(`Page ${i}: Image ${imgName} loaded. Kind: ${img ? img.kind : 'unknown'}`);
                        } catch (e) {
                            console.error(`Page ${i}: Error loading image ${imgName}:`, e.message);
                        }
                    } else {
                        console.log(`Page ${i}: Inline image found.`);
                    }
                }
            }
            console.log(`Page ${i}: Found ${imageCount} images.`);
        }
    } catch (err) {
        console.error("PDF analysis failed:", err);
    }
}

analyzePDF();
