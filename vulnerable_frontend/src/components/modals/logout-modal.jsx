import { Modal } from "antd";
import { useDispatch } from "react-redux";
import { logoutUser } from "../../api/auth";
import "./modals.css";

const LogoutModal = ({ showLogoutModal, setShowLogoutModal }) => {
  const dispatch = useDispatch();

  const handleOk = async () => {
    await dispatch(logoutUser());
    setShowLogoutModal(false);
  };

  const handleCancel = () => {
    setShowLogoutModal(false);
  };

  return (
    <Modal
      width={350}
      okText="Yes"
      visible={showLogoutModal}
      onOk={handleOk}
      onCancel={handleCancel}
    >
      <p className="logout-text">Do you want to logout?</p>
    </Modal>
  );
};

export { LogoutModal };
