import { TableData, TableColumn, TableRow, TableCell } from './types'

export function generateId(): string {
  return Math.random().toString(36).substring(2, 9)
}

export function createEmptyCell(columnId: string): TableCell {
  return {
    id: generateId(),
    value: '',
    type: 'text',
  }
}

export function createEmptyRow(columns: TableColumn[]): TableRow {
  const cells: Record<string, TableCell> = {}
  columns.forEach((col) => {
    cells[col.id] = createEmptyCell(col.id)
  })
  return {
    id: generateId(),
    cells,
  }
}

export function createEmptyColumn(width: number = 120): TableColumn {
  return {
    id: generateId(),
    width,
    minWidth: 60,
  }
}

export function createInitialTableData(cols: number = 3, rows: number = 3, totalWidth?: number): TableData {
  const columns: TableColumn[] = []
  // Calculate column width: if totalWidth provided, divide evenly (minus space for buttons)
  const buttonSpace = 64 // Space for delete row buttons (32) + add column button (32)
  const availableWidth = totalWidth ? totalWidth - buttonSpace : cols * 120
  const columnWidth = Math.max(60, Math.floor(availableWidth / cols))

  for (let i = 0; i < cols; i++) {
    columns.push(createEmptyColumn(columnWidth))
  }

  const tableRows: TableRow[] = []
  for (let i = 0; i < rows; i++) {
    tableRows.push(createEmptyRow(columns))
  }

  return { columns, rows: tableRows }
}

export function addColumnToData(data: TableData): TableData {
  const newColumn = createEmptyColumn()
  const newColumns = [...data.columns, newColumn]

  const newRows = data.rows.map((row) => ({
    ...row,
    cells: {
      ...row.cells,
      [newColumn.id]: createEmptyCell(newColumn.id),
    },
  }))

  return { columns: newColumns, rows: newRows }
}

export function addRowToData(data: TableData): TableData {
  const newRow = createEmptyRow(data.columns)
  return { ...data, rows: [...data.rows, newRow] }
}

export function removeColumnFromData(data: TableData, columnId: string): TableData {
  if (data.columns.length <= 1) return data // Keep at least one column

  const newColumns = data.columns.filter((col) => col.id !== columnId)
  const newRows = data.rows.map((row) => {
    const newCells = { ...row.cells }
    delete newCells[columnId]
    return { ...row, cells: newCells }
  })

  return { columns: newColumns, rows: newRows }
}

export function removeRowFromData(data: TableData, rowId: string): TableData {
  if (data.rows.length <= 1) return data // Keep at least one row
  return { ...data, rows: data.rows.filter((row) => row.id !== rowId) }
}

export function updateCellValue(
  data: TableData,
  rowId: string,
  columnId: string,
  value: string
): TableData {
  const newRows = data.rows.map((row) => {
    if (row.id !== rowId) return row
    return {
      ...row,
      cells: {
        ...row.cells,
        [columnId]: { ...row.cells[columnId], value },
      },
    }
  })
  return { ...data, rows: newRows }
}

export function updateColumnWidth(
  data: TableData,
  columnId: string,
  width: number
): TableData {
  const newColumns = data.columns.map((col) => {
    if (col.id !== columnId) return col
    return { ...col, width: Math.max(col.minWidth, Math.min(400, width)) }
  })
  return { ...data, columns: newColumns }
}

export function getNextCell(
  data: TableData,
  currentRowId: string,
  currentColumnId: string,
  direction: 'next' | 'prev' | 'up' | 'down'
): { rowId: string; columnId: string } | null {
  const rowIndex = data.rows.findIndex((r) => r.id === currentRowId)
  const colIndex = data.columns.findIndex((c) => c.id === currentColumnId)

  if (rowIndex === -1 || colIndex === -1) return null

  let newRowIndex = rowIndex
  let newColIndex = colIndex

  switch (direction) {
    case 'next':
      newColIndex++
      if (newColIndex >= data.columns.length) {
        newColIndex = 0
        newRowIndex++
      }
      break
    case 'prev':
      newColIndex--
      if (newColIndex < 0) {
        newColIndex = data.columns.length - 1
        newRowIndex--
      }
      break
    case 'up':
      newRowIndex--
      break
    case 'down':
      newRowIndex++
      break
  }

  if (newRowIndex < 0 || newRowIndex >= data.rows.length) return null
  if (newColIndex < 0 || newColIndex >= data.columns.length) return null

  return {
    rowId: data.rows[newRowIndex].id,
    columnId: data.columns[newColIndex].id,
  }
}
