import { AlertCircle, CheckCircle2, HelpCircle, PenLine, Quote } from 'lucide-react';
import { AuditStatus, ProvenanceTag } from '../types/brief';

interface StatusLabelProps {
  status: AuditStatus;
  className?: string;
}

/**
 * Unboxed semantic status label — always pairs color with icon and explicit text
 * (never pill capsules, never hue-only signaling).
 */
export function StatusLabel({ status, className = '' }: StatusLabelProps) {
  if (status === AuditStatus.Confirmed) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#34D399] whitespace-nowrap shrink-0 ${className}`}>
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Confirmed</span>
      </span>
    );
  }
  if (status === AuditStatus.Unclear) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#FBBF24] whitespace-nowrap shrink-0 ${className}`}>
        <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Unclear</span>
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#F87171] whitespace-nowrap shrink-0 ${className}`}>
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Missing</span>
    </span>
  );
}

interface ProvenanceLabelProps {
  tag: ProvenanceTag;
  className?: string;
}

export function ProvenanceLabel({ tag, className = '' }: ProvenanceLabelProps) {
  if (tag === ProvenanceTag.ClientQuoted) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] whitespace-nowrap shrink-0 ${className}`}>
        <Quote className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Client-quoted</span>
      </span>
    );
  }
  if (tag === ProvenanceTag.ManualEdit) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#A5B4FC] whitespace-nowrap shrink-0 ${className}`}>
        <PenLine className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Manual edit</span>
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#FBBF24] whitespace-nowrap shrink-0 ${className}`}>
      <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>To be confirmed</span>
    </span>
  );
}

interface SourceProvenanceLabelProps {
  source: 'client_request' | 'client_reply' | 'to_be_confirmed';
  className?: string;
}

export function SourceProvenanceLabel({ source, className = '' }: SourceProvenanceLabelProps) {
  if (source === 'client_reply') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#5EEAD4] whitespace-nowrap shrink-0 ${className}`}>
        <Quote className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Client reply</span>
      </span>
    );
  }
  if (source === 'client_request') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#5CEEFF] whitespace-nowrap shrink-0 ${className}`}>
        <Quote className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Client request</span>
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#FCD34D] whitespace-nowrap shrink-0 ${className}`}>
      <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>To be confirmed</span>
    </span>
  );
}
