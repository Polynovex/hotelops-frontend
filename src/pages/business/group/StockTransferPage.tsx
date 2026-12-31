import { useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  InputAdornment,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import SearchRounded from '@mui/icons-material/SearchRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import { api } from '../../../services/api';
import { organizationService } from '../../../services/organization.service';
import { useMyProperties } from '../../../components/PropertySwitcher';
import { EmptyNote, GroupShell, headSx, SectionCard } from './GroupUi';

interface Item {
  id: string;
  name: string;
  sku: string;
  unit: string;
  currentStock: number;
}

/**
 * Moves stock from the property you are working at to another in the group.
 * Both sides are recorded as TRANSFER movements; the item is matched at the
 * destination by SKU, or created there.
 */
const StockTransferPage = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const { data: mine } = useMyProperties();
  const items = useQuery<Item[]>({ queryKey: ['inventory-items-transfer'], queryFn: async () => (await api.get('/inventory/items')).data });
  const [item, setItem] = useState<Item | null>(null);
  const [to, setTo] = useState('');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const activeId = mine?.activeHotelId;
  const activeName = mine?.properties.find((p) => p.hotelId === activeId)?.name;
  const destinations = useMemo(
    () => (mine?.properties ?? []).filter((p) => p.hotelId !== activeId && mine?.groupPropertyIds.includes(p.hotelId)),
    [mine, activeId]
  );
  const canTransfer = Boolean(activeId && mine?.groupPropertyIds.includes(activeId));
  const qty = Number(quantity);
  const tooMuch = Boolean(item && qty > item.currentStock);
  const toName = destinations.find((d) => d.hotelId === to)?.name;
  const list = (items.data ?? []).filter((i) => `${i.name} ${i.sku}`.toLowerCase().includes(search.trim().toLowerCase()));

  const submit = async () => {
    if (!item || !to || !(qty > 0) || !activeId) return;
    setBusy(true);
    try {
      await organizationService.transferStock({ fromHotelId: activeId, toHotelId: to, itemId: item.id, quantity: qty, notes: notes || undefined });
      enqueueSnackbar(`Moved ${qty} ${item.unit} of ${item.name} to ${toName}.`, { variant: 'success' });
      setItem(null);
      setQuantity('');
      setNotes('');
      await queryClient.invalidateQueries({ queryKey: ['inventory-items-transfer'] });
    } catch (err) {
      enqueueSnackbar(err instanceof Error ? err.message : 'Transfer failed', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <GroupShell
      title="Stock transfer"
      subtitle={
        <>
          Send stock from <strong>{activeName || 'this property'}</strong> to another property in the group. Both properties record the movement. Switch property in the header to send
          from elsewhere.
        </>
      }
    >
      {!canTransfer && (
        <Alert severity="info" sx={{ mb: 3 }}>
          Transfers are for the owner and regional managers covering this property.
        </Alert>
      )}
      {canTransfer && destinations.length === 0 && (
        <Alert severity="info" sx={{ mb: 3 }}>
          There is no other property in your group to send stock to yet.
        </Alert>
      )}

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'minmax(360px, 5fr) 7fr' }, alignItems: 'start' }}>
        <SectionCard icon={LocalShippingOutlined} title="New transfer" subtitle="The item is matched at the other property by SKU, or created there.">
          <Stack spacing={2} sx={{ p: 2.5 }}>
            <Autocomplete
              options={items.data ?? []}
              loading={items.isLoading}
              value={item}
              onChange={(_e, v) => setItem(v)}
              getOptionLabel={(o) => `${o.name} (${o.sku})`}
              renderOption={(props, o) => (
                <li {...props} key={o.id}>
                  <Stack direction="row" justifyContent="space-between" sx={{ width: '100%' }}>
                    <span>
                      {o.name} <Typography component="span" variant="caption" color="text.secondary">({o.sku})</Typography>
                    </span>
                    <Typography variant="caption" color="text.secondary">
                      {o.currentStock} {o.unit}
                    </Typography>
                  </Stack>
                </li>
              )}
              renderInput={(params) => <TextField {...params} label="Item" />}
            />
            <Stack direction="row" spacing={1} alignItems="center">
              <TextField label="From" value={activeName || 'This property'} disabled fullWidth />
              <ArrowForwardRounded color="action" />
              <TextField select label="To property" value={to} onChange={(e) => setTo(e.target.value)} fullWidth>
                {destinations.map((d) => (
                  <MenuItem key={d.hotelId} value={d.hotelId}>
                    {d.name}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            <TextField
              label="Quantity"
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              error={tooMuch}
              inputProps={{ min: 0 }}
              InputProps={{ endAdornment: item ? <InputAdornment position="end">{item.unit}</InputAdornment> : undefined }}
              helperText={tooMuch ? `Only ${item!.currentStock} ${item!.unit} in stock` : item ? `${item.currentStock} ${item.unit} in stock here` : ' '}
            />
            <TextField label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} multiline minRows={2} />
            <Button
              variant="contained"
              size="large"
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <LocalShippingOutlined />}
              onClick={() => setConfirming(true)}
              disabled={busy || !canTransfer || !item || !to || !(qty > 0) || tooMuch}
            >
              {busy ? 'Transferring…' : 'Transfer stock'}
            </Button>
          </Stack>
        </SectionCard>

        <SectionCard
          icon={Inventory2Outlined}
          title={`Stock at ${activeName || 'this property'}`}
          subtitle="Choose a row to transfer that item."
          action={
            <TextField
              size="small"
              placeholder="Search items"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" /></InputAdornment> }}
              sx={{ minWidth: 220 }}
            />
          }
        >
          {items.isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
              <CircularProgress size={24} />
            </Box>
          ) : list.length === 0 ? (
            <EmptyNote
              icon={Inventory2Outlined}
              title={(items.data ?? []).length ? 'No items match your search' : 'No stock items at this property'}
              hint={(items.data ?? []).length ? undefined : 'Add items under Finance → Inventory first.'}
            />
          ) : (
            <TableContainer sx={{ maxHeight: 520 }}>
              <Table size="small" stickyHeader>
                <TableHead sx={headSx}>
                  <TableRow>
                    <TableCell>Item</TableCell>
                    <TableCell>SKU</TableCell>
                    <TableCell align="right">In stock</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {list.map((i) => (
                    <TableRow key={i.id} hover selected={item?.id === i.id} onClick={() => setItem(i)} sx={{ cursor: 'pointer' }}>
                      <TableCell sx={{ fontWeight: 600 }}>{i.name}</TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {i.sku}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        {i.currentStock > 0 ? (
                          `${i.currentStock} ${i.unit}`
                        ) : (
                          <Chip size="small" variant="outlined" color="warning" label="Out of stock" />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </SectionCard>
      </Box>

      <ConfirmationDialog
        open={confirming}
        title="Transfer this stock?"
        message={item ? `${qty} ${item.unit} of ${item.name} leaves ${activeName || 'this property'} and is added to ${toName}. Both properties record the movement.` : ''}
        confirmLabel="Transfer"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void submit();
        }}
      />
    </GroupShell>
  );
};

export default StockTransferPage;
