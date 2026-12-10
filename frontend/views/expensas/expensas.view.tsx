'use client';

import Panel from './components/panel/panel';
import ExpensaList from './components/expensa/list';

const Layout = () => {
  return (
    <div className='mt-3'>
      <Panel />
      <ExpensaList />
    </div>
  );
};

export default Layout;
