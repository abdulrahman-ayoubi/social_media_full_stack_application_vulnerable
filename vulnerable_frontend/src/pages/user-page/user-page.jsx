import { Layout } from "antd";
import { Content } from "antd/lib/layout/layout";
import { useDispatch, useSelector } from "react-redux";
import { Outlet } from "react-router-dom";
import { useEffect } from "react";
import { getUserData, getUserList } from "../../api/social";
import { Sidebar, SidebarRecommendations } from "../../components";

const UserPage = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((store) => store.auth);
  const userID = user?.userID;
  const { posts } = useSelector((store) => store.posts);
  const { userData } = useSelector((store) => store.userData);

  useEffect(() => {
    if (userID) {
      dispatch(getUserData(userID));
      dispatch(getUserList());
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts]);

  useEffect(() => {
    dispatch(getUserList());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData]);

  return (
    <Layout>
      <Sidebar />
      <Content className="content">
        <Outlet />
      </Content>
      <SidebarRecommendations />
    </Layout>
  );
};

export { UserPage };
