/** Same 2–100 character requirement as the organization creation API. */
export function validateCompanyName(value: string): string | null {
  const name=value.trim();
  if(!name) return 'Informe o nome da sua empresa ou loja para continuar.';
  if(name.length<2) return 'O nome da empresa precisa ter pelo menos 2 caracteres.';
  if(name.length>100) return 'O nome da empresa deve ter no máximo 100 caracteres.';
  return null;
}
