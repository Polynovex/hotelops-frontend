import { useMemo, useState } from 'react';
import { Alert, Autocomplete, Button, CircularProgress, Container, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Layout from '../../../components/Layout';
import { api } from '../../../services/api';
import { organizationService } from '../../../services/organization.service';
import { useMyProperties } from '../../../components/PropertySwitcher';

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
  const { data: mine } = useMyProperties();
  const items = useQuery<Item[]>({ queryKey: ['inventory-items-transfer'], queryFn: async () => (await api.get('/inventory/items')).data });
  const [item, setItem] = useState<Item | null>(null);
  const [to, setTo] = useState('');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const activeId = mine?.activeHotelId;
  const activeName = mine?.properties.find((p) => p.hotelId === activeId)?.name;
  const destinations = useMemo(
    () => (mine?.properties ?? []).filter((p) => p.hotelId !== activeId && mine?.groupPropertyIds.includes(p.hotelId)),
    [mine, activeId]
  );
  const canTransfer = Boolean(activeId && mine?.groupPropertyIds.includes(activeId));
  const qty = Number(quantity);

  const submit = async () => {
    if (!item || !to || !(qty > 0) || !activeId) return;
    setBusy(true);
    setMessage(null);
    try {
      await organizationService.transferStock({ fromHotelId: activeId, toHotelId: to, itemId: item.id, quantity: qty, notes: notes || undefined });
      setMessage({ type: 'success', text: `Moved ${qty} ${item.unit} of ${item.name} to ${destinations.find((d) => d.hotelId === to)?.name}.` });
      setItem(null);
      setQuantity('');
      setNotes('');
      await queryClient.invalidateQueries({ queryKey: ['inventory-items-transfer'] });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Transfer failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <Container maxWidth="md" sx={{ py: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Stock transfer
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Send stock from <strong>{activeName || 'this property'}</strong> to another property in the group. Switch property in the header to send from elsewhere.
        </Typography>
        {!canTransfer && <Alert severity="info">Transfers are for the owner and regional managers covering this property.</Alert>}
        {message && (
          <Alert severity={message.type} sx={{ mb: 2 }}>
            {message.text}
          </Alert>
        )}
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
          <Stack spacing={2}>
            <Autocomplete
              options={items.data ?? []}
              loading={items.isLoading}
              value={item}
              onChange={(_e, v) => setItem(v)}
              getOptionLabel={(o) => `${o.name} (${o.sku}) — ${o.currentStock} ${o.unit} in stock`}
              renderInput={(params) => <TextField {...params} label="Item" />}
            />
            <TextField select label="To property" value={to} onChange={(e) => setTo(e.target.value)}>
              {destinations.map((d) => (
                <MenuItem key={d.hotelId} value={d.hotelId}>
                  {d.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Quantity"
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              error={Boolean(item && qty > item.currentStock)}
              helperText={item && qty > item.currentStock ? `Only ${item.currentStock} ${item.unit} in stock` : item ? item.unit : ' '}
            />
            <TextField label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} multiline minRows={2} />
            <Button
              variant="contained"
              onClick={submit}
              disabled={busy || !canTransfer || !item || !to || !(qty > 0) || Boolean(item && qty > item.currentStock)}
            >
              {busy ? <CircularProgress size={18} /> : 'Transfer stock'}
            </Button>
          </Stack>
        </Paper>
      </Container>
    </Layout>
  );
};

export default StockTransferPage;
