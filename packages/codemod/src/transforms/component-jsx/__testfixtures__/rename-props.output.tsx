// @ts-nocheck
import { ActionButton, Checkbox, SearchField, TextField } from '@sopt-mds/ui';

export const Form = () => (
  <form>
    <ActionButton size='small' type='submit'>
      저장
    </ActionButton>
    <TextField label='이름' description='한글로 적어 주세요' value='' onChange={() => {}} />
    <SearchField value='' onSearch={() => {}} onClear={() => {}} onChange={() => {}} />
    <Checkbox label='동의' checked size='small' />
  </form>
);
