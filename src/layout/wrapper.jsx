import React from 'react';
import { ToastContainer } from 'react-toastify';

const Wrapper = ({ children }) => {
  return (
    <>
      {children}
      <ToastContainer position="top-center" autoClose={2000} hideProgressBar closeOnClick={false} draggable={false} />
    </>
  );
};

export default Wrapper;