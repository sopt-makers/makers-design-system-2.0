// @ts-nocheck
import { Button } from "@sopt-makers/ui";
import { IconChevronRight as Arrow, IconEye, IconLink, IconUnlocked } from "@sopt-makers/icons";
import {
  IconPlus,
  IconBirthOutlined,
  IconCheck,
  IconSearchOutlined,
  IconTrashOutlined,
} from "@sopt-mds/icons";

export const Trash = styled(IconTrashOutlined, { width: 16, height: 16 });
export const Bare = styled(IconTrashOutlined)`
  color: red;
`;

export const Fab = styled(Button)``;
export const [, setOpen] = useState(false);
export const icons = { IconTrash: IconTrashOutlined, check: IconCheck };

export const App = () => {
  return (
    <div>
      <IconPlus />

      <IconTrashOutlined width={16} height={16} />
      <IconCheck />

      <IconBirthOutlined style={{ width: 20, height: 20 }}></IconBirthOutlined>
      <IconCheck width={16} stroke="white" />
      <Button RightIcon={Arrow} LeftIcon={IconUnlocked} />
      <Fab LeftIcon={IconLink} />
      <Trash />
      <IconSearchOutlined width={16} />
    </div>
  );
};

export const Inner = ({ IconTrash }: Props) => <IconTrash />;

export { IconEye };
