import { useState, useRef, useEffect, useCallback } from 'react'
import { TableData, TableWidgetProps } from './types'
import { TABLE_COLORS, TABLE_SIZES } from './constants'
import {
  createInitialTableData,
  addColumnToData,
  addRowToData,
  removeColumnFromData,
  removeRowFromData,
  updateCellValue,
  updateColumnWidth,
  getNextCell,
} from './utils'

export default function Table({ initialData, onDataChange }: TableWidgetProps) {
  const [data, setData] = useState<TableData>(()=>initialData??createInitialTableData())
  const [initialized, setInitialized] = useState(false)
  const [selectedCell, setSelectedCell] = useState<{
    rowId: string
    columnId: string
  } | null>(null)
  const [editingCell, setEditingCell] = useState<{
    rowId: string
    columnId: string
  } | null>(null)
  const [hoveredColumn, setHoveredColumn] = useState<string | null>(null)
  const [hoveredRow, setHoveredRow] = useState<string | null>(null)
  const [resizingColumn, setResizingColumn] = useState<string | null>(null)
  const [resizeStartX, setResizeStartX] = useState(0)
  const [resizeStartWidth, setResizeStartWidth] = useState(0)
  const [isHoveringTable, setIsHoveringTable] = useState(false)

  const tableRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Initialize table data with proper column widths based on container
  useEffect(() => {
    if (initialized) return
    if (initialData) {
      setData(initialData)
      setInitialized(true)
      return
    }
    // Measure container width and create table with proper column widths
    if (containerRef.current) {
      const containerWidth = containerRef.current.offsetWidth
      setData(createInitialTableData(3, 3, containerWidth))
      setInitialized(true)
    }
  }, [initialData, initialized])

  // Update parent when data changes
  useEffect(() => {
    if(initialized)onDataChange?.(data)
  }, [data, initialized, onDataChange])

  // Focus input when editing
  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [editingCell])

  // Handle column resize - only the dragged column changes size
  const handleResizeStart = useCallback(
    (e: React.MouseEvent, columnId: string) => {
      e.preventDefault()
      e.stopPropagation()
      if (!data) return
      const column = data.columns.find((c) => c.id === columnId)
      if (!column) return

      setResizingColumn(columnId)
      setResizeStartX(e.clientX)
      setResizeStartWidth(column.width)
    },
    [data]
  )

  useEffect(() => {
    if (!resizingColumn) return

    const handleMouseMove = (e: MouseEvent) => {
      const delta = e.clientX - resizeStartX
      const newWidth = Math.max(TABLE_SIZES.minColumnWidth, resizeStartWidth + delta)
      setData((prev) => updateColumnWidth(prev, resizingColumn, newWidth))
    }

    const handleMouseUp = () => {
      setResizingColumn(null)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [resizingColumn, resizeStartX, resizeStartWidth])

  // Handle cell selection and editing
  const handleCellClick = (rowId: string, columnId: string) => {
    if (editingCell?.rowId === rowId && editingCell?.columnId === columnId) {
      return
    }
    setSelectedCell({ rowId, columnId })
    setEditingCell(null)
  }

  const handleCellDoubleClick = (rowId: string, columnId: string) => {
    setSelectedCell({ rowId, columnId })
    setEditingCell({ rowId, columnId })
  }

  const handleCellChange = (rowId: string, columnId: string, value: string) => {
    setData((prev) => updateCellValue(prev, rowId, columnId, value))
  }

  const handleCellBlur = () => {
    setEditingCell(null)
  }

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!selectedCell) return

    if (editingCell) {
      if (e.key === 'Escape') {
        setEditingCell(null)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const nextCell = getNextCell(
          data,
          selectedCell.rowId,
          selectedCell.columnId,
          'down'
        )
        if (nextCell) {
          setSelectedCell(nextCell)
          setEditingCell(null)
        } else {
          setEditingCell(null)
        }
      } else if (e.key === 'Tab') {
        e.preventDefault()
        const nextCell = getNextCell(
          data,
          selectedCell.rowId,
          selectedCell.columnId,
          e.shiftKey ? 'prev' : 'next'
        )
        if (nextCell) {
          setSelectedCell(nextCell)
          setEditingCell(nextCell)
        }
      }
    } else {
      if (e.key === 'Enter' || e.key === 'F2') {
        e.preventDefault()
        setEditingCell(selectedCell)
      } else if (e.key === 'Tab') {
        e.preventDefault()
        const nextCell = getNextCell(
          data,
          selectedCell.rowId,
          selectedCell.columnId,
          e.shiftKey ? 'prev' : 'next'
        )
        if (nextCell) {
          setSelectedCell(nextCell)
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        const nextCell = getNextCell(
          data,
          selectedCell.rowId,
          selectedCell.columnId,
          'up'
        )
        if (nextCell) setSelectedCell(nextCell)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        const nextCell = getNextCell(
          data,
          selectedCell.rowId,
          selectedCell.columnId,
          'down'
        )
        if (nextCell) setSelectedCell(nextCell)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        const nextCell = getNextCell(
          data,
          selectedCell.rowId,
          selectedCell.columnId,
          'prev'
        )
        if (nextCell) setSelectedCell(nextCell)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        const nextCell = getNextCell(
          data,
          selectedCell.rowId,
          selectedCell.columnId,
          'next'
        )
        if (nextCell) setSelectedCell(nextCell)
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        handleCellChange(selectedCell.rowId, selectedCell.columnId, '')
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        // Start editing on any character key
        setEditingCell(selectedCell)
        handleCellChange(selectedCell.rowId, selectedCell.columnId, e.key)
      }
    }
  }

  // Add/Remove handlers
  const handleAddColumn = () => {
    setData((prev) => addColumnToData(prev))
  }

  const handleAddRow = () => {
    setData((prev) => addRowToData(prev))
  }

  const handleRemoveColumn = (columnId: string) => {
    setData((prev) => removeColumnFromData(prev, columnId))
  }

  const handleRemoveRow = (rowId: string) => {
    setData((prev) => removeRowFromData(prev, rowId))
  }

  // Show measuring container before initialization
  if (!initialized) {
    return (
      <div ref={containerRef} style={{ width: '100%', height: 100 }} />
    )
  }

  return (
    <div
      ref={tableRef}
      style={{
        position: 'relative',
        width: 'fit-content',
        marginRight: 'auto',
        outline: 'none',
      }}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHoveringTable(true)}
      onMouseLeave={() => setIsHoveringTable(false)}
    >
      {/* Delete Column Buttons Row - Above Table */}
      <div
        style={{
          display: 'flex',
          height: 24,
          marginBottom: 4,
          marginLeft: 32, // Offset for delete row buttons column
        }}
      >
        {data.columns.map((column, colIndex) => (
          <div
            key={column.id}
            style={{
              width: column.width,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
            }}
            onMouseEnter={() => setHoveredColumn(column.id)}
            onMouseLeave={() => setHoveredColumn(null)}
          >
            {isHoveringTable && hoveredColumn === column.id && data.columns.length > 1 && (
              <button
                onClick={() => handleRemoveColumn(column.id)}
                style={{
                  width: 18,
                  height: 18,
                  border: 'none',
                  borderRadius: 4,
                  background: TABLE_COLORS.deleteButtonBg,
                  color: TABLE_COLORS.deleteButton,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  fontWeight: 600,
                  opacity: 0,
                  animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                }}
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Main Content: Delete Row Buttons + Table + Add Column Button */}
      <div style={{ display: 'flex', alignItems: 'stretch' }}>
        {/* Delete Row Buttons - Left of Table */}
        <div
          style={{
            width: 28,
            display: 'flex',
            flexDirection: 'column',
            marginRight: 4,
          }}
        >
          {/* Spacer for header row */}
          <div style={{ height: TABLE_SIZES.cellHeight + 1 }} />
          {/* Delete buttons for each row */}
          {data.rows.map((row) => (
            <div
              key={row.id}
              style={{
                height: TABLE_SIZES.cellHeight + 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onMouseEnter={() => setHoveredRow(row.id)}
              onMouseLeave={() => setHoveredRow(null)}
            >
              {isHoveringTable && hoveredRow === row.id && data.rows.length > 1 && (
                <button
                  onClick={() => handleRemoveRow(row.id)}
                  style={{
                    width: 18,
                    height: 18,
                    border: 'none',
                    borderRadius: 4,
                    background: TABLE_COLORS.deleteButtonBg,
                    color: TABLE_COLORS.deleteButton,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 600,
                    opacity: 0,
                    animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                  }}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Table Container */}
        <div
          style={{
            flex: 1,
            border: `1px solid ${TABLE_COLORS.border}`,
            borderRadius: 8,
            overflow: 'hidden',
            background: 'transparent',
          }}
        >
          {/* Header Row */}
          <div
            style={{
              display: 'flex',
              borderBottom: `1px solid ${TABLE_COLORS.border}`,
            }}
          >
            {data.columns.map((column, colIndex) => (
              <div
                key={column.id}
                style={{
                  position: 'relative',
                  width: column.width,
                  minWidth: column.minWidth,
                  borderRight:
                    colIndex < data.columns.length - 1
                      ? `1px solid ${TABLE_COLORS.border}`
                      : 'none',
                }}
                onMouseEnter={() => setHoveredColumn(column.id)}
                onMouseLeave={() => setHoveredColumn(null)}
              >
                {/* Header Cell */}
                <div
                  style={{
                    height: TABLE_SIZES.cellHeight,
                    padding: `0 ${TABLE_SIZES.cellPadding}px`,
                    display: 'flex',
                    alignItems: 'center',
                    fontSize: 13,
                    fontWeight: 500,
                    color: TABLE_COLORS.textMuted,
                    userSelect: 'none',
                    background: 'transparent',
                  }}
                >
                  {String.fromCharCode(65 + colIndex)}
                </div>

                {/* Resize Handle */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    right: -2,
                    width: TABLE_SIZES.resizeHandleWidth,
                    height: '100%',
                    cursor: 'col-resize',
                    background:
                      resizingColumn === column.id
                        ? TABLE_COLORS.resizeHandleActive
                        : 'transparent',
                    zIndex: 10,
                  }}
                  onMouseDown={(e) => handleResizeStart(e, column.id)}
                  onMouseEnter={(e) => {
                    if (!resizingColumn) {
                      e.currentTarget.style.background = TABLE_COLORS.resizeHandle
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!resizingColumn) {
                      e.currentTarget.style.background = 'transparent'
                    }
                  }}
                />
              </div>
            ))}
          </div>

          {/* Data Rows */}
          {data.rows.map((row, rowIndex) => (
            <div
              key={row.id}
              style={{
                display: 'flex',
                borderBottom:
                  rowIndex < data.rows.length - 1
                    ? `1px solid ${TABLE_COLORS.border}`
                    : 'none',
              }}
              onMouseEnter={() => setHoveredRow(row.id)}
              onMouseLeave={() => setHoveredRow(null)}
            >
              {data.columns.map((column, colIndex) => {
                const cell = row.cells[column.id]
                const isSelected =
                  selectedCell?.rowId === row.id &&
                  selectedCell?.columnId === column.id
                const isEditing =
                  editingCell?.rowId === row.id &&
                  editingCell?.columnId === column.id

                return (
                  <div
                    key={column.id}
                    style={{
                      position: 'relative',
                      width: column.width,
                      minWidth: column.minWidth,
                      height: TABLE_SIZES.cellHeight,
                      borderRight:
                        colIndex < data.columns.length - 1
                          ? `1px solid ${TABLE_COLORS.border}`
                          : 'none',
                      background: isSelected
                        ? 'rgba(44, 47, 46, 0.04)'
                        : 'transparent',
                      boxShadow: isSelected
                        ? `inset 0 0 0 2px ${TABLE_COLORS.selectedCell}`
                        : 'none',
                    }}
                    onClick={() => handleCellClick(row.id, column.id)}
                    onDoubleClick={() => handleCellDoubleClick(row.id, column.id)}
                  >
                    {isEditing ? (
                      <input
                        id={`table-cell-${row.id}-${column.id}`}
                        ref={inputRef}
                        type="text"
                        value={cell?.value || ''}
                        onChange={(e) =>
                          handleCellChange(row.id, column.id, e.target.value)
                        }
                        onBlur={handleCellBlur}
                        style={{
                          width: '100%',
                          height: '100%',
                          border: 'none',
                          outline: 'none',
                          padding: `0 ${TABLE_SIZES.cellPadding}px`,
                          fontSize: 13,
                          fontFamily: 'inherit',
                          background: 'transparent',
                          color: TABLE_COLORS.text,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          padding: `0 ${TABLE_SIZES.cellPadding}px`,
                          display: 'flex',
                          alignItems: 'center',
                          fontSize: 13,
                          color: TABLE_COLORS.text,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {cell?.value || ''}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
        </div>

        {/* Add Column Button - Right of Table */}
        <div
          style={{
            width: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: 4,
          }}
        >
          {isHoveringTable && (
            <button
              onClick={handleAddColumn}
              style={{
                width: 20,
                height: 20,
                border: `1px dashed ${TABLE_COLORS.addButton}`,
                borderRadius: 4,
                background: 'transparent',
                color: TABLE_COLORS.addButton,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                fontWeight: 400,
                opacity: 0,
                animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                transition: 'border-color 0.15s ease, color 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = TABLE_COLORS.addButtonHover
                e.currentTarget.style.color = TABLE_COLORS.addButtonHover
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = TABLE_COLORS.addButton
                e.currentTarget.style.color = TABLE_COLORS.addButton
              }}
            >
              +
            </button>
          )}
        </div>
      </div>

      {/* Add Row Button - Below Table */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          marginTop: 8,
          marginLeft: 32, // Offset for delete row buttons column
          height: 24,
        }}
      >
        {isHoveringTable && (
          <button
            onClick={handleAddRow}
            style={{
              width: 20,
              height: 20,
              border: `1px dashed ${TABLE_COLORS.addButton}`,
              borderRadius: 4,
              background: 'transparent',
              color: TABLE_COLORS.addButton,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
              fontWeight: 400,
              opacity: 0,
              animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
              transition: 'border-color 0.15s ease, color 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = TABLE_COLORS.addButtonHover
              e.currentTarget.style.color = TABLE_COLORS.addButtonHover
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = TABLE_COLORS.addButton
              e.currentTarget.style.color = TABLE_COLORS.addButton
            }}
          >
            +
          </button>
        )}
      </div>
    </div>
  )
}
