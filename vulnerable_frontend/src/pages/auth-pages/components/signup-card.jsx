import { toast } from "react-toastify";
import { Input, Checkbox, Button } from "antd";
import { registerUser } from "../../../api/auth";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { UserOutlined, EyeOutlined, MailOutlined } from "@ant-design/icons";
import { initialSignUpInput, toastConstants } from "../../../utils/constants";
import { useState } from "react";
import { signupFormValidation } from "../../../utils";

const SignUpCard = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { status } = useSelector((store) => store.auth);
  const [signUpLoading, setSignUpLoading] = useState(false);
  const [signUpInput, setSignUpInput] = useState(initialSignUpInput);
  const { firstName, lastName, email, password, acceptTC } = signUpInput;
  const [viewPassword, setViewPassword] = useState(false);

  const signUpClick = async () => {
    setSignUpLoading(true);
    if (signupFormValidation(signUpInput)) {
      try {
        const result = await dispatch(
          registerUser({ firstName, lastName, email, password })
        );

        if (registerUser.fulfilled.match(result)) {
          toast.success(toastConstants.loginAfterSignup);
          navigate("/user/explore", { replace: true });
        } else {
          throw new Error(result.payload || toastConstants.signupFailed);
        }
      } catch (err) {
        toast.error(err.message || toastConstants.signupFailed);
      }
    } else {
      toast.warn("Enter correct details");
    }
    setSignUpLoading(false);
  };

  return (
    <div>
      <p className="login_label">First Name</p>
      <Input
        className="login_input"
        placeholder="First Name"
        onChange={(e) =>
          setSignUpInput({ ...signUpInput, firstName: e.target.value })
        }
        prefix={<UserOutlined />}
      />
      <p className="login_label">Last Name</p>
      <Input
        className="login_input"
        placeholder="Last Name"
        onChange={(e) =>
          setSignUpInput({ ...signUpInput, lastName: e.target.value })
        }
        prefix={<UserOutlined />}
      />
      <p className="login_label">Email</p>
      <Input
        className="login_input"
        placeholder="Email Id"
        onChange={(e) =>
          setSignUpInput({ ...signUpInput, email: e.target.value })
        }
        prefix={<MailOutlined />}
      />
      <p className="login_label">Password</p>
      <Input
        type={viewPassword ? "text" : "password"}
        className="login_input"
        placeholder="Password"
        prefix={<EyeOutlined onClick={() => setViewPassword(!viewPassword)} />}
        onChange={(e) =>
          setSignUpInput({ ...signUpInput, password: e.target.value })
        }
      />
      <Checkbox
        className="remember_me"
        onChange={() => {
          setSignUpInput({ ...signUpInput, acceptTC: !signUpInput.acceptTC });
        }}
        checked={acceptTC}
      >
        Accept Terms & Conditions
      </Checkbox>
      <Button
        onClick={signUpClick}
        className="login_button"
        block={true}
        type="primary"
        loading={signUpLoading || status === "loading"}
      >
        Sign Up
      </Button>
    </div>
  );
};

export { SignUpCard };
