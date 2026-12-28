import React from 'react';
import { Box, Paper, Stack, Typography } from '@mui/material';

interface SectionBlockProps {
  title: string;
  /** Why this section is here, when the title alone is not enough. */
  description?: string;
  action?: React.ReactNode;
  /**
   * A panel, as on the owner dashboard: the title sits inside a bordered
   * card with the content. Leave off for a row of figure cards or quick
   * actions, which sit on the page ground under a plain heading.
   */
  card?: boolean;
  /** Padding inside the card; 0 when the content runs edge to edge (lists). */
  dense?: boolean;
  children: React.ReactNode;
}

/** The owner dashboard's panel: 12px corners, a hairline border, no shadow. */
export const panelSx = {
  bgcolor: 'background.paper',
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: '12px',
  boxShadow: 'none'
} as const;

/** A titled group within a dashboard, styled like the owner dashboard's sections. */
const SectionBlock = ({ title, description, action, card = false, dense = false, children }: SectionBlockProps) => {
  const heading = (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: card ? 2 : 1.5, px: card && dense ? 2.5 : 0, pt: card && dense ? 2.5 : 0 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {card ? (
          <Typography variant="h6">{title}</Typography>
        ) : (
          <Typography sx={{ fontSize: '1rem', fontWeight: 600, lineHeight: '24px' }}>{title}</Typography>
        )}
        {description ? (
          <Typography variant="body2" color="text.secondary">
            {description}
          </Typography>
        ) : null}
      </Box>
      {action ? <Box sx={{ flexShrink: 0 }}>{action}</Box> : null}
    </Stack>
  );

  if (card) {
    return (
      <Paper component="section" sx={{ ...panelSx, p: dense ? 0 : 2.5, overflow: 'hidden' }}>
        {heading}
        {children}
      </Paper>
    );
  }
  return (
    <Box component="section">
      {heading}
      {children}
    </Box>
  );
};

export default SectionBlock;
