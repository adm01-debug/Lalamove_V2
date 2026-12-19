import { motion } from 'framer-motion';
import { Download, FileBarChart, FileSpreadsheet, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/PageHeader';
import { itemVariants } from './constantes';

interface ReportsHeaderProps {
  refreshing: boolean;
  onRefresh: () => void;
  onExportCSV: () => void;
  onExportExcel: () => void;
  onExportJSON: () => void;
  onExportPDF: () => void;
}

export function ReportsHeader({
  refreshing,
  onRefresh,
  onExportCSV,
  onExportExcel,
  onExportJSON,
  onExportPDF,
}: ReportsHeaderProps) {
  return (
    <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
<div className="flex items-center gap-4 min-w-0">
  <div className="relative shrink-0">
    <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-info/30 blur-xl rounded-2xl" />
    <div className="relative p-3 rounded-2xl bg-gradient-to-br from-primary to-info shadow-lg">
      <FileBarChart aria-hidden="true" className="w-7 h-7 text-primary-foreground" />
    </div>
  </div>
  <PageHeader
    className="flex-1"
    titulo="Relatórios Avançados"
    descricao="Custo, performance e geografia com filtros e exportação"
  />
</div>
<div className="flex items-center gap-2 flex-wrap">
  <Button variant="outline" size="icon" onClick={onRefresh} disabled={refreshing} aria-label="Atualizar">
    <RefreshCw aria-hidden="true" className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
  </Button>
  <Button variant="outline" size="sm" onClick={onExportCSV} className="gap-2">
    <Download aria-hidden="true" className="w-4 h-4" /> CSV
  </Button>
  <Button variant="outline" size="sm" onClick={onExportExcel} className="gap-2">
    <FileSpreadsheet aria-hidden="true" className="w-4 h-4" /> Excel
  </Button>
  <Button variant="outline" size="sm" onClick={onExportJSON} className="gap-2">
    <Download aria-hidden="true" className="w-4 h-4" /> JSON
  </Button>
  <Button variant="outline" size="sm" onClick={onExportPDF} className="gap-2">
    <Download aria-hidden="true" className="w-4 h-4" /> PDF
  </Button>
</div>
    </motion.div>
  );
}
