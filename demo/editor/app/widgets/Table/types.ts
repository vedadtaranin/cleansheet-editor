export interface TableCell {
  id: string
  value: string
  type: 'text' | 'number' | 'checkbox' | 'date'
}

export interface TableColumn {
  id: string
  width: number
  minWidth: number
}

export interface TableRow {
  id: string
  cells: Record<string, TableCell>
}

export interface TableData {
  columns: TableColumn[]
  rows: TableRow[]
}

export interface TableWidgetProps {
  initialData?: TableData
  onDataChange?: (data: TableData) => void
}
