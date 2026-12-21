// @ts-nocheck
import { Button, CheckBox, SearchField, TextField } from '@sopt-makers/ui';

export const Form = () => (
  <form>
    <Button size='sm' type='submit'>
      저장
    </Button>
    <TextField labelText='이름' descriptionText='한글로 적어 주세요' value='' onChange={() => {}} />
    <SearchField value='' onSubmit={() => {}} onReset={() => {}} onChange={() => {}} />
    <CheckBox label='동의' checked />
  </form>
);
