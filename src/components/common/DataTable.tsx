import { Key, ReactNode, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { TableRowsRounded } from '@mui/icons-material';

export interface DataTableColumn<T> {
  key: keyof T | string;
  label: string;
  align?: 'left' | 'right' | 'center';
  minWidth?: number;
  render?: (row: T) => ReactNode;
}

interface DataTableProps<T extends object> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey?: (row: T) => Key;
  emptyText?: string;
  rowsPerPageOptions?: number[];
  defaultRowsPerPage?: number;
  minWidth?: number;
  maxHeight?: number | string;
  stickyHeader?: boolean;
}

const DataTable = <T extends object>({
  columns,
  rows,
  rowKey,
  emptyText = 'No data found.',
  rowsPerPageOptions = [10, 25, 50],
  defaultRowsPerPage,
  minWidth,
  maxHeight = 560,
  stickyHeader = true
}: DataTableProps<T>) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const initialRowsPerPage = defaultRowsPerPage || (isMobile ? 5 : 10);

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(initialRowsPerPage);

  useEffect(() => {
    setRowsPerPage(initialRowsPerPage);
    setPage(0);
  }, [initialRowsPerPage]);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(rows.length / rowsPerPage) - 1);
    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [rows.length, rowsPerPage, page]);

  const paginatedRows = useMemo(() => {
    const start = page * rowsPerPage;
    return rows.slice(start, start + rowsPerPage);
  }, [page, rows, rowsPerPage]);

  const tableMinWidth =
    minWidth || columns.reduce((acc, column) => acc + (column.minWidth || 160), 0);

  const getCellValue = (row: T, key: DataTableColumn<T>['key']) => {
    return (row as Record<string, unknown>)[String(key)];
  };

  return (
    <Paper variant="outlined" sx={{ borderRadius: '12px', overflow: 'hidden' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2.5, py: 1.75 }}>
        <Typography sx={{ fontSize: '0.875rem', fontWeight: 600 }}>
          {rows.length.toLocaleString()} {rows.length === 1 ? 'record' : 'records'}
        </Typography>
        <Typography variant="caption">{columns.length} columns</Typography>
      </Stack>

      <TableContainer sx={{ overflowX: 'auto', maxHeight, borderTop: `1px solid ${theme.palette.divider}` }}>
        <Table stickyHeader={stickyHeader} size="small" sx={{ minWidth: tableMinWidth }}>
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell
                  key={String(column.key)}
                  align={column.align || 'left'}
                  sx={{ minWidth: column.minWidth, py: 1.5, '&:first-of-type': { pl: 2.5 }, '&:last-of-type': { pr: 2.5 } }}
                >
                  {column.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {paginatedRows.map((row, index) => (
              <TableRow key={rowKey?.(row) || `${page}-${index}`} hover sx={{ height: 50 }}>
                {columns.map((column) => (
                  <TableCell
                    key={String(column.key)}
                    align={column.align || 'left'}
                    sx={{ py: 1, '&:first-of-type': { pl: 2.5 }, '&:last-of-type': { pr: 2.5 } }}
                  >
                    {column.render ? column.render(row) : String(getCellValue(row, column.key) ?? '')}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length} sx={{ border: 'none', py: 6 }}>
                  <Stack alignItems="center" spacing={1}>
                    <Box sx={{ width: 44, height: 44, borderRadius: '10px', display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'text.secondary' }}>
                      <TableRowsRounded />
                    </Box>
                    <Typography variant="subtitle2">No rows to display</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {emptyText}
                    </Typography>
                  </Stack>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={rows.length}
        page={page}
        onPageChange={(_event, nextPage) => setPage(nextPage)}
        rowsPerPage={rowsPerPage}
        rowsPerPageOptions={isMobile ? [5, 10, 25] : rowsPerPageOptions}
        onRowsPerPageChange={(event) => {
          setRowsPerPage(Number(event.target.value));
          setPage(0);
        }}
        sx={{ px: { xs: 1, md: 1.5 }, borderTop: `1px solid ${theme.palette.divider}` }}
      />
    </Paper>
  );
};

export default DataTable;
