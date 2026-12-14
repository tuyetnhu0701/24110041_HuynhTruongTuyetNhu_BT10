package vn.iotstar.models;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class UpdateAvatarRequest {

    @NotBlank(message = "Vui lòng chọn ảnh hoặc nhập đường dẫn ảnh")
    private String images;
}
