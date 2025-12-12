import express from 'express'
import ExcelJS from 'exceljs'
import { GenerateResponseSchema } from '../schemas'

export const downloadRouter = express.Router()

downloadRouter.post('/', async (req: express.Request, res: express.Response) => {
  try {
    const validation = GenerateResponseSchema.safeParse(req.body)
    if (!validation.success) {
      res.status(400).json({ error: `Validation error: ${validation.error.message}` })
      return
    }

    const generateResponse = validation.data

    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Test Cases')

    sheet.columns = [
      { header: 'Test Case ID', key: 'id', width: 20 },
      { header: 'Title', key: 'title', width: 40 },
      { header: 'Category', key: 'category', width: 20 },
      { header: 'Step ID', key: 'stepId', width: 12 },
      { header: 'Step Description', key: 'stepDescription', width: 60 },
      { header: 'Test Data', key: 'testData', width: 30 },
      { header: 'Expected Result', key: 'expectedResult', width: 40 }
    ]

    generateResponse.cases.forEach((tc) => {
      if (!tc.steps || tc.steps.length === 0) {
        sheet.addRow({
          id: tc.id,
          title: tc.title,
          category: tc.category,
          stepId: '',
          stepDescription: '',
          testData: tc.testData || '',
          expectedResult: tc.expectedResult
        })
      } else {
        tc.steps.forEach((step, idx) => {
          sheet.addRow({
            id: tc.id,
            title: tc.title,
            category: tc.category,
            stepId: `S${String(idx + 1).padStart(2, '0')}`,
            stepDescription: step,
            testData: tc.testData || '',
            expectedResult: idx === tc.steps.length - 1 ? tc.expectedResult : ''
          })
        })
      }
    })

    // Auto-filter and freeze header row
    sheet.autoFilter = 'A1:G1'
    sheet.views = [{ state: 'frozen', ySplit: 1 }]

    const buffer = await workbook.xlsx.writeBuffer()

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="test-cases.xlsx"`)
    res.send(Buffer.from(buffer))
  } catch (err) {
    console.error('Error generating Excel:', err)
    res.status(500).json({ error: 'Failed to generate Excel file' })
  }
})

export default downloadRouter
