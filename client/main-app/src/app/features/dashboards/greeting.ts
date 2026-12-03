export function greeting(name: string, now = new Date()): string {
  const h = now.getHours();
  const part = h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const first = name.split(' ')[0];
  return first && first !== 'There' ? `${part}, ${first}` : part;
}
