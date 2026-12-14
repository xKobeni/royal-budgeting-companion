import { technicalRoutesEnabled, TechnicalUnavailable } from "../application/technical";
import RepositoryLab from "../components/RepositoryLab";
export default function Route() {
  return technicalRoutesEnabled ? <RepositoryLab /> : <TechnicalUnavailable />;
}
