// packages/excel/src/excel.worker.ts
import ExcelJS from 'exceljs';

// 监听主线程发来的消息
self.onmessage = async (e: MessageEvent) => {
    try {
        const arrayBuffer = e.data;
        const workbook = new ExcelJS.Workbook();

        // 在独立线程中加载并解析 Excel 二进制流
        await workbook.xlsx.load(arrayBuffer);

        const sheets: any[] = [];

        // 提取所有 Sheet 的数据
        workbook.eachSheet((worksheet, sheetId) => {
            const rows: any[] = [];
            // 遍历每一行，把数据存入二维数组
            worksheet.eachRow((row) => {
                // exceljs 的 row.values 是从索引 1 开始的，我们 slice(1) 把它变成正常的 0 基数组
                const rowData = Array.isArray(row.values) ? row.values.slice(1) : [];
                rows.push(rowData);
            });

            sheets.push({
                id: sheetId,
                name: worksheet.name,
                rows: rows,
                rowCount: rows.length
            });
        });

        // 解析完毕，把干净的数据发回主线程
        self.postMessage({ type: 'success', sheets });
    } catch (err: any) {
        self.postMessage({ type: 'error', error: err.message });
    }
};