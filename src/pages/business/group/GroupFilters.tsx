import { useMemo, useState } from 'react';
import { Box, Chip, MenuItem, OutlinedInput, Paper, Select, Stack, TextField, Typography } from '@mui/material';
import { useMyProperties } from '../../../components/PropertySwitcher';

export interface GroupFilterValue {
  from: string;
  to: string;
  properties: string[];
}

// Local calendar date (toISOString would shift it by the time zone).
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const defaultGroupFilter = (): GroupFilterValue => {
  const now = new Date();
  return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(now), properties: [] };
};

export const useGroupFilter = () => useState<GroupFilterValue>(defaultGroupFilter);

export const naira = (value: number | null | undefined) =>
  `₦${Math.round(Number(value) || 0).toLocaleString('en-NG')}`;

/** Date range and property filter shared by every group view. Empty selection = all properties in scope. */
const GroupFilters = ({ value, onChange }: { value: GroupFilterValue; onChange: (next: GroupFilterValue) => void }) => {
  const { data } = useMyProperties();
  const options = useMemo(
    () => (data?.properties ?? []).filter((p) => data?.groupPropertyIds?.includes(p.hotelId)),
    [data]
  );
  const nameOf = (id: string) => options.find((p) => p.hotelId === id)?.name ?? id;

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 2 }}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
        <TextField type="date" size="small" label="From" value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })} InputLabelProps={{ shrink: true }} />
        <TextField type="date" size="small" label="To" value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })} InputLabelProps={{ shrink: true }} />
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Select
            multiple
            displayEmpty
            size="small"
            fullWidth
            value={value.properties}
            onChange={(e) => onChange({ ...value, properties: typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value })}
            input={<OutlinedInput />}
            renderValue={(selected) =>
              selected.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  All properties ({options.length})
                </Typography>
              ) : (
                <Stack direction="row" spacing={0.5} flexWrap="wrap">
                  {selected.map((id) => (
                    <Chip key={id} size="small" label={nameOf(id)} />
                  ))}
                </Stack>
              )
            }
          >
            {options.map((p) => (
              <MenuItem key={p.hotelId} value={p.hotelId}>
                {p.name}
              </MenuItem>
            ))}
          </Select>
        </Box>
      </Stack>
    </Paper>
  );
};

export default GroupFilters;
