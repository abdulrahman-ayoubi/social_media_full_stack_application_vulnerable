import { Input, Button } from "antd";
import { EyeOutlined, MailOutlined } from "@ant-design/icons";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  initialLoginInput,
} from "../../../utils/constants";
import { loginUser } from "../../../api/auth";
import { loginFormValidation } from "../../../utils";

const LoginCard = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/user/explore";

  const { user, status } = useSelector((store) => store.auth);
  const userID = user?.userID;
  const [loginInput, setloginInput] = useState(initialLoginInput);
  const [viewPassword, setViewPassword] = useState(false);

  const loginClick = async (demoLoginCredentials) => {
    if (demoLoginCredentials || loginFormValidation(loginInput)) {
      try {
        if (demoLoginCredentials) {
          setloginInput(demoLoginCredentials);
          dispatch(loginUser(demoLoginCredentials));
        } else {
          dispatch(loginUser(loginInput));
        }
      } catch (err) {}
    } else {
      toast.warn("Enter valid details");
    }
  };

  useEffect(() => {
    if (userID) {
      navigate(from);
    }
  }, [userID, navigate, from]);

  return (
    <div className="login_card">
      <p className="login_label">Email</p>
      <Input
        className="login_input"
        placeholder="Email Id"
        prefix={<MailOutlined />}
        onChange={(e) =>
          setloginInput({ ...loginInput, email: e.target.value })
        }
        value={loginInput.email}
      />
      <p className="login_label">Password</p>
      <Input
        type={viewPassword ? "text" : "password"}
        className="login_input"
        placeholder="Password"
        prefix={<EyeOutlined onClick={() => setViewPassword(!viewPassword)} />}
        onChange={(e) =>
          setloginInput({ ...loginInput, password: e.target.value })
        }
        value={loginInput.password}
      />
      <Button
        onClick={() => loginClick(false)}
        className="login_button"
        block={true}
        type="primary"
        loading={status === "loading"}
      >
        Login
      </Button>

    </div>
  );
};

export { LoginCard };
