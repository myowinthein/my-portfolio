import React, { createContext } from "react";
import useAllBlogData from "../hooks/AllBlogData";

export const BlogContext = createContext();

const ContextProvider = ({ children, enabled = false }) => {
  const value = useAllBlogData({ enabled });
  return (
    <BlogContext.Provider value={value}>
      {children}
    </BlogContext.Provider>
  );
};

export default ContextProvider;
