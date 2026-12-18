import { useSelector } from "react-redux";
import { Typography } from "antd";
import { changeTitle } from "../../utils";
import { PostContainer } from "../../components";
import { titleConstants } from "../../utils/constants";

const BookmarkPage = () => {
  const { Title } = Typography;

  const { userData } = useSelector((store) => store.userData);
  const { user } = useSelector((store) => store.auth);
  const userID = user?.userID;

  changeTitle(titleConstants.bookmarkPage);
  return (
    <div className="bookmarks_wrapper">
      <div className="bookmark_header">
        <Title level={2}>Your Bookmarks</Title>
      </div>
      <PostContainer
        bookmarks={userData?.bookmarks?.bookmarks}
        userID={userID}
        mode="bookmark"
      />
    </div>
  );
};

export { BookmarkPage };
