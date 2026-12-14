import { redirect } from 'next/navigation';

// "/" no tiene pantalla propia: la principal es cobranza.
export default function Page() {
  redirect('/cobranza');
}
