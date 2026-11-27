import { NextResponse } from 'next/server';

export function middleware(request) {
  const destination = request.nextUrl.clone();
  const project = destination.searchParams.getAll('project').at(-1);

  if (project && /^[a-z0-9-]+$/.test(project)) {
    destination.pathname = `/work/${project}`;
    destination.searchParams.delete('project');
  } else if (destination.pathname === '/home-dark') {
    destination.pathname = '/';
  } else {
    return NextResponse.next();
  }

  return NextResponse.redirect(destination, 308);
}

export const config = {
  matcher: [
    '/home-dark',
    { source: '/', has: [{ type: 'query', key: 'project' }] },
    { source: '/work', has: [{ type: 'query', key: 'project' }] },
  ],
};
